import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../../identity/application/credentials'
import { createHttpMaterialCategoryGateway } from './httpMaterialCategoryGateway'

type Responder = (request: Request) => Response | Promise<Response>

const BASE = 'http://api.test/api/v1/admin/materials/categories'
const errorBody = { error: { code: 'code', message: 'mensagem do servidor' } }
const dto = { id: '00000000-0000-4000-8000-0000000000c1', name: 'Tecidos' }

function setup(responder: Responder) {
  const requests: Request[] = []
  const credentials = createCredentialStore()
  credentials.set('secret-token')
  const fetcher = vi.fn(async (request: Request) => {
    requests.push(request.clone())
    return responder(request)
  }) as unknown as typeof fetch
  const gateway = createHttpMaterialCategoryGateway({
    baseUrl: 'http://api.test/',
    credentials,
    onUnauthorized: vi.fn(async () => false),
    fetch: fetcher,
  })
  return { gateway, requests }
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

describe('list', () => {
  it('envia limit e offset e valida o corpo', async () => {
    const { gateway, requests } = setup(() => Response.json([dto]))
    const result = await gateway.list({ limit: 25, offset: 50 })
    expect(result).toEqual({ ok: true, value: [{ id: dto.id, name: 'Tecidos' }] })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(`${BASE}?limit=25&offset=50`)
    expect(requests[0].headers.get('Authorization')).toBe('Bearer secret-token')
  })

  it('item inválido vira unexpected', async () => {
    const { gateway } = setup(() => Response.json([{ id: 1, name: 'x' }]))
    expect(await gateway.list({ limit: 1, offset: 0 })).toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
  })

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [422, 'validation'],
    [503, 'unavailable'],
    [404, 'unexpected'],
    [500, 'unexpected'],
  ])('mapeia %i', async (code, kind) => {
    const { gateway } = setup(status(code))
    expect(await gateway.list({ limit: 1, offset: 0 })).toEqual({ ok: false, error: { kind } })
  })

  it('falha de rede vira network', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('fail')
    })
    expect(await gateway.list({ limit: 1, offset: 0 })).toEqual({
      ok: false,
      error: { kind: 'network' },
    })
  })
})

describe('create', () => {
  it('201 devolve a categoria', async () => {
    const { gateway, requests } = setup(() => Response.json(dto, { status: 201 }))
    expect(await gateway.create({ name: 'Tecidos' })).toEqual({
      ok: true,
      value: { id: dto.id, name: 'Tecidos' },
    })
    expect(requests[0].method).toBe('POST')
    expect(await requests[0].json()).toEqual({ name: 'Tecidos' })
  })

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [409, 'conflict'],
    [422, 'validation'],
    [503, 'unavailable'],
    [404, 'unexpected'],
  ])('mapeia %i', async (code, kind) => {
    const { gateway } = setup(status(code))
    expect(await gateway.create({ name: 'x' })).toEqual({ ok: false, error: { kind } })
  })

  it('200 não documentado vira unexpected', async () => {
    const { gateway } = setup(() => Response.json(dto, { status: 200 }))
    expect(await gateway.create({ name: 'x' })).toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
  })
})

describe('rename', () => {
  it('200 devolve a categoria', async () => {
    const { gateway, requests } = setup(() => Response.json({ ...dto, name: 'Novo' }))
    expect(await gateway.rename(dto.id, { name: 'Novo' })).toEqual({
      ok: true,
      value: { id: dto.id, name: 'Novo' },
    })
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(`${BASE}/${dto.id}`)
  })

  it.each([
    [404, 'not_found'],
    [409, 'conflict'],
    [422, 'validation'],
    [403, 'forbidden'],
    [503, 'unavailable'],
  ])('mapeia %i', async (code, kind) => {
    const { gateway } = setup(status(code))
    expect(await gateway.rename(dto.id, { name: 'x' })).toEqual({ ok: false, error: { kind } })
  })
})

describe('remove', () => {
  it('204 confirma', async () => {
    const { gateway, requests } = setup(status(204))
    expect(await gateway.remove(dto.id)).toEqual({ ok: true, value: undefined })
    expect(requests[0].method).toBe('DELETE')
  })

  it.each([
    [404, 'not_found'],
    [409, 'conflict'],
    [403, 'forbidden'],
    [422, 'unexpected'],
  ])('mapeia %i', async (code, kind) => {
    const { gateway } = setup(status(code))
    expect(await gateway.remove(dto.id)).toEqual({ ok: false, error: { kind } })
  })
})
