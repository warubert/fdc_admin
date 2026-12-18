import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../../identity/application/credentials'
import type { CatalogErrorKind } from '../../catalog/domain/category'
import { createHttpPriceGateway } from './httpPriceGateway'

type Responder = (request: Request) => Response | Promise<Response>

const VARIANT_ID = '00000000-0000-0000-0000-0000000000v1'
const PRICE_URL = `http://api.test/api/v1/admin/catalog/variants/${VARIANT_ID}/price`
const errorBody = { error: { code: 'code', message: 'mensagem do servidor' } }
const priceDto = { variant_id: VARIANT_ID, amount: '129.90', currency: 'BRL' }

function setup(responder: Responder, onUnauthorized = vi.fn(async () => false)) {
  const requests: Request[] = []
  const credentials = createCredentialStore()
  credentials.set('secret-token')
  const fetcher = vi.fn(async (request: Request) => {
    requests.push(request.clone())
    return responder(request)
  }) as unknown as typeof fetch
  const gateway = createHttpPriceGateway({
    baseUrl: 'http://api.test/',
    credentials,
    onUnauthorized,
    fetch: fetcher,
  })
  return { gateway, requests, credentials }
}

const status = (code: number) => () =>
  code === 204 ? new Response(null, { status: 204 }) : Response.json(errorBody, { status: code })

let consoleSpies: ReturnType<typeof vi.spyOn>[] = []
beforeEach(() => {
  consoleSpies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
    vi.spyOn(console, method).mockImplementation(() => {}),
  )
})
afterEach(() => {
  for (const spy of consoleSpies) {
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
  }
})

const GET_MAP: Partial<Record<number, CatalogErrorKind>> = {
  401: 'unauthorized',
  403: 'forbidden',
  404: 'not_found',
  503: 'unavailable',
}
const SET_MAP: Partial<Record<number, CatalogErrorKind>> = { ...GET_MAP, 422: 'validation' }
const CODES = [401, 403, 404, 409, 422, 429, 500, 503]

describe('get', () => {
  it('consulta o preço da variante e devolve o valor como texto', async () => {
    const { gateway, requests } = setup(() => Response.json(priceDto))
    expect(await gateway.get(VARIANT_ID)).toEqual({
      ok: true,
      value: { variantId: VARIANT_ID, amount: '129.90', currency: 'BRL' },
    })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(PRICE_URL)
    expect(requests[0].headers.get('Authorization')).toBe('Bearer secret-token')
  })

  it('mantém o texto exato do valor', async () => {
    const { gateway } = setup(() => Response.json({ ...priceDto, amount: '1234.5' }))
    expect(await gateway.get(VARIANT_ID)).toMatchObject({ ok: true, value: { amount: '1234.5' } })
  })

  it.each(CODES.map((code) => [code, GET_MAP[code] ?? 'unexpected'] as const))(
    '%i → %s',
    async (code, kind) => {
      const { gateway } = setup(status(code))
      expect(await gateway.get(VARIANT_ID)).toEqual({ ok: false, error: { kind } })
    },
  )

  it.each([
    ['amount número', { ...priceDto, amount: 129.9 }],
    ['moeda diferente de BRL', { ...priceDto, currency: 'USD' }],
    ['variante diferente da pedida', { ...priceDto, variant_id: 'outra' }],
    ['três casas decimais', { ...priceDto, amount: '1.234' }],
    ['amount negativo', { ...priceDto, amount: '-1.00' }],
    ['amount ausente', { variant_id: VARIANT_ID, currency: 'BRL' }],
    ['corpo que não é objeto', 'texto'],
  ])('200 com %s vira unexpected', async (_, body) => {
    const { gateway } = setup(() => Response.json(body))
    expect(await gateway.get(VARIANT_ID)).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })

  it('falha de transporte vira network', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await gateway.get(VARIANT_ID)).toEqual({ ok: false, error: { kind: 'network' } })
  })

  it('repete a consulta depois de renovar a sessão', async () => {
    const onUnauthorized = vi.fn(async () => {
      credentials.set('renewed-token')
      return true
    })
    const { gateway, requests, credentials } = setup(
      (request) =>
        request.headers.get('Authorization') === 'Bearer renewed-token'
          ? Response.json(priceDto)
          : Response.json(errorBody, { status: 401 }),
      onUnauthorized,
    )
    expect((await gateway.get(VARIANT_ID)).ok).toBe(true)
    expect(requests).toHaveLength(2)
  })
})

describe('set', () => {
  it('envia PUT com o corpo exato e devolve sucesso no 204', async () => {
    const { gateway, requests } = setup(status(204))
    expect(await gateway.set(VARIANT_ID, '1234.5')).toEqual({ ok: true, value: undefined })
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(PRICE_URL)
    expect(await requests[0].text()).toBe('{"amount":"1234.5"}')
  })

  it.each(CODES.map((code) => [code, SET_MAP[code] ?? 'unexpected'] as const))(
    '%i → %s',
    async (code, kind) => {
      const { gateway } = setup(status(code))
      expect(await gateway.set(VARIANT_ID, '10')).toEqual({ ok: false, error: { kind } })
    },
  )

  it('falha de transporte vira network', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await gateway.set(VARIANT_ID, '10')).toEqual({ ok: false, error: { kind: 'network' } })
  })

  it('401 não é repetido', async () => {
    const { gateway, requests } = setup(
      status(401),
      vi.fn(async () => true),
    )
    await gateway.set(VARIANT_ID, '10')
    expect(requests).toHaveLength(1)
  })
})
