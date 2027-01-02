import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../../identity/application/credentials'
import type { CatalogErrorKind } from '../domain/category'
import { createHttpVariantGateway } from './httpVariantGateway'

type Responder = (request: Request) => Response | Promise<Response>

const PRODUCT_ID = '00000000-0000-0000-0000-0000000000p1'
const VARIANT_ID = '00000000-0000-0000-0000-0000000000v1'
const VARIANTS = `http://api.test/api/v1/admin/catalog/products/${PRODUCT_ID}/variants`
const errorBody = { error: { code: 'code', message: 'mensagem do servidor' } }
const variantDto = {
  id: VARIANT_ID,
  product_id: PRODUCT_ID,
  name: 'Camiseta azul M',
  sku: 'CAM-AZUL-M',
  options: [
    { name: 'Tamanho', value: 'M' },
    { name: 'Cor', value: 'Azul' },
  ],
  status: 'active',
  price: null,
  effective_price: '89.90',
  currency: 'BRL',
  stock_quantity: 7,
}
const variant = {
  id: VARIANT_ID,
  productId: PRODUCT_ID,
  name: 'Camiseta azul M',
  sku: 'CAM-AZUL-M',
  options: [
    { name: 'Tamanho', value: 'M' },
    { name: 'Cor', value: 'Azul' },
  ],
  status: 'active',
  price: null,
  effectivePrice: '89.90',
  stockQuantity: 7,
}
const input = {
  name: 'Azul M',
  sku: 'cam-azul-m',
  options: [{ name: 'Tamanho', value: 'M' }],
  price: null,
}

function setup(responder: Responder, onUnauthorized = vi.fn(async () => false)) {
  const requests: Request[] = []
  const credentials = createCredentialStore()
  credentials.set('secret-token')
  const fetcher = vi.fn(async (request: Request) => {
    requests.push(request.clone())
    return responder(request)
  }) as unknown as typeof fetch
  const gateway = createHttpVariantGateway({
    baseUrl: 'http://api.test/',
    credentials,
    onUnauthorized,
    fetch: fetcher,
  })
  return { gateway, requests, credentials }
}

const status = (code: number) => () =>
  code === 204 ? new Response(null, { status: 204 }) : Response.json(errorBody, { status: code })
const conflict = (body: unknown) => () =>
  typeof body === 'string'
    ? new Response(body, { status: 409 })
    : Response.json(body, { status: 409 })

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

type Gateway = ReturnType<typeof createHttpVariantGateway>
const OPERATIONS: Record<string, (gateway: Gateway) => Promise<unknown>> = {
  list: (gateway) => gateway.list(PRODUCT_ID, { limit: 25, offset: 0 }),
  create: (gateway) => gateway.create(PRODUCT_ID, input),
  update: (gateway) => gateway.update(PRODUCT_ID, VARIANT_ID, input),
  archive: (gateway) => gateway.archive(VARIANT_ID),
}

/** data-model.md → CatalogError (ampliado); o 409 de criar/editar é testado à parte. */
const STATUS_MAP: Record<string, Partial<Record<number, CatalogErrorKind>>> = {
  list: { 401: 'unauthorized', 403: 'forbidden', 422: 'validation', 503: 'unavailable' },
  create: {
    401: 'unauthorized',
    403: 'forbidden',
    404: 'not_found',
    422: 'validation',
    503: 'unavailable',
  },
  update: {
    401: 'unauthorized',
    403: 'forbidden',
    404: 'not_found',
    422: 'validation',
    503: 'unavailable',
  },
  archive: {
    401: 'unauthorized',
    403: 'forbidden',
    404: 'not_found',
    409: 'conflict',
    503: 'unavailable',
  },
}

const statusCases = Object.entries(STATUS_MAP).flatMap(([operation, map]) =>
  [401, 403, 404, 409, 422, 500, 503]
    .filter((code) => !(code === 409 && (operation === 'create' || operation === 'update')))
    .map((code) => [operation, code, map[code] ?? 'unexpected'] as const),
)

describe('mapa de status por operação', () => {
  it.each(statusCases)('%s: %i → %s', async (operation, code, kind) => {
    const { gateway } = setup(status(code))
    expect(await OPERATIONS[operation](gateway)).toEqual({ ok: false, error: { kind } })
  })

  it.each(Object.keys(OPERATIONS))('%s: falha de transporte vira network', async (operation) => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await OPERATIONS[operation](gateway)).toEqual({
      ok: false,
      error: { kind: 'network' },
    })
  })
})

describe('list', () => {
  it('consulta a página do produto e traduz o transporte', async () => {
    const { gateway, requests } = setup(() =>
      Response.json([variantDto, { ...variantDto, id: 'v2', options: [], status: 'archived' }]),
    )
    expect(await gateway.list(PRODUCT_ID, { limit: 25, offset: 50 })).toEqual({
      ok: true,
      value: [variant, { ...variant, id: 'v2', options: [], status: 'archived' }],
    })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(`${VARIANTS}?limit=25&offset=50`)
    expect(requests[0].headers.get('Authorization')).toBe('Bearer secret-token')
  })

  it.each([
    ['objeto em vez de lista', { items: [] }],
    ['estado fora do enum', [{ ...variantDto, status: 'draft' }]],
    ['opções ausentes', [{ ...variantDto, options: undefined }]],
    ['opção sem valor', [{ ...variantDto, options: [{ name: 'Cor' }] }]],
    ['produto ausente', [{ ...variantDto, product_id: undefined }]],
    ['nome ausente', [{ ...variantDto, name: undefined }]],
    ['preço numérico', [{ ...variantDto, price: 99.9 }]],
    ['preço efetivo ausente', [{ ...variantDto, effective_price: undefined }]],
    ['estoque não inteiro', [{ ...variantDto, stock_quantity: 1.5 }]],
    ['estoque negativo', [{ ...variantDto, stock_quantity: -1 }]],
  ])('corpo inválido (%s) vira unexpected', async (_, body) => {
    const { gateway } = setup(() => Response.json(body))
    expect(await gateway.list(PRODUCT_ID, { limit: 25, offset: 0 })).toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
  })

  it('repete a consulta depois de renovar a sessão', async () => {
    const onUnauthorized = vi.fn(async () => {
      credentials.set('renewed-token')
      return true
    })
    const { gateway, requests, credentials } = setup(
      (request) =>
        request.headers.get('Authorization') === 'Bearer renewed-token'
          ? Response.json([variantDto])
          : Response.json(errorBody, { status: 401 }),
      onUnauthorized,
    )
    expect((await gateway.list(PRODUCT_ID, { limit: 25, offset: 0 })).ok).toBe(true)
    expect(requests).toHaveLength(2)
  })
})

describe('create e update', () => {
  it('create envia POST com nome, SKU, opções e preço e devolve o id', async () => {
    const { gateway, requests } = setup(() => Response.json({ id: 'new-id' }, { status: 201 }))
    expect(await gateway.create(PRODUCT_ID, input)).toEqual({ ok: true, value: { id: 'new-id' } })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(VARIANTS)
    expect(await requests[0].json()).toEqual(input)
  })

  it('update envia PUT com o conjunto completo de opções', async () => {
    const full = {
      name: 'Azul G',
      price: '99.90',
      sku: 'CAM-AZUL-M',
      options: [
        { name: 'Tamanho', value: 'G' },
        { name: 'Cor', value: 'Azul' },
      ],
    }
    const { gateway, requests } = setup(status(204))
    expect(await gateway.update(PRODUCT_ID, VARIANT_ID, full)).toEqual({
      ok: true,
      value: undefined,
    })
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(`${VARIANTS}/${VARIANT_ID}`)
    expect(await requests[0].json()).toEqual(full)
  })

  it('sem opções envia lista vazia', async () => {
    const { gateway, requests } = setup(() => Response.json({ id: 'x' }, { status: 201 }))
    await gateway.create(PRODUCT_ID, { ...input, sku: 'unica', options: [] })
    expect(await requests[0].json()).toEqual({ ...input, sku: 'unica', options: [] })
  })

  const conflictCases = [
    ['duplicate_sku', { kind: 'conflict', reason: 'duplicate_sku' }],
    [
      'duplicate_variant_combination',
      { kind: 'conflict', reason: 'duplicate_variant_combination' },
    ],
    ['active_variant_needs_price', { kind: 'conflict', reason: 'active_variant_needs_price' }],
    ['conflict', { kind: 'conflict' }],
    ['outro_codigo', { kind: 'conflict' }],
  ] as const

  it.each(conflictCases)('create: 409 com código %s', async (code, error) => {
    const { gateway } = setup(conflict({ error: { code, message: 'x' } }))
    expect(await gateway.create(PRODUCT_ID, input)).toEqual({ ok: false, error })
  })

  it.each(conflictCases)('update: 409 com código %s', async (code, error) => {
    const { gateway } = setup(conflict({ error: { code, message: 'x' } }))
    expect(await gateway.update(PRODUCT_ID, VARIANT_ID, input)).toEqual({ ok: false, error })
  })

  it.each([
    ['corpo ausente', ''],
    ['corpo não JSON', 'texto'],
    ['sem error', { code: 'duplicate_sku' }],
    ['código com tipo inválido', { error: { code: 7 } }],
  ])('409 com %s vira conflito sem reason', async (_, body) => {
    const { gateway } = setup(conflict(body))
    expect(await gateway.create(PRODUCT_ID, input)).toEqual({
      ok: false,
      error: { kind: 'conflict' },
    })
    expect(await gateway.update(PRODUCT_ID, VARIANT_ID, input)).toEqual({
      ok: false,
      error: { kind: 'conflict' },
    })
  })

  it.each(['create', 'update'] as const)('%s: 401 não é repetido', async (operation) => {
    const { gateway, requests } = setup(
      status(401),
      vi.fn(async () => true),
    )
    await OPERATIONS[operation](gateway)
    expect(requests).toHaveLength(1)
  })
})

describe('archive', () => {
  it('envia POST sem corpo para a variante', async () => {
    const { gateway, requests } = setup(status(204))
    expect(await gateway.archive(VARIANT_ID)).toEqual({ ok: true, value: undefined })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(
      `http://api.test/api/v1/admin/catalog/variants/${VARIANT_ID}/archive`,
    )
  })

  it('409 é conflito sem reason, sem ler o corpo', async () => {
    const { gateway } = setup(conflict({ error: { code: 'duplicate_sku', message: 'x' } }))
    expect(await gateway.archive(VARIANT_ID)).toEqual({ ok: false, error: { kind: 'conflict' } })
  })

  it('401 não é repetido', async () => {
    const { gateway, requests } = setup(
      status(401),
      vi.fn(async () => true),
    )
    await gateway.archive(VARIANT_ID)
    expect(requests).toHaveLength(1)
  })
})

describe('tom da cor (ADR-040)', () => {
  const listed = (options: unknown) =>
    setup(() => Response.json([{ ...variantDto, options }])).gateway.list(PRODUCT_ID, {
      limit: 25,
      offset: 0,
    })

  it('lê o tom; sem tom ou de um backend anterior, a opção fica só com o nome', async () => {
    const result = await listed([
      { name: 'Cor', value: 'Azul', color: '#1f3a5f' },
      { name: 'Tamanho', value: 'M', color: null },
      { name: 'Tecido', value: 'Linho' },
    ])
    expect(result).toStrictEqual({
      ok: true,
      value: [
        {
          ...variant,
          options: [
            { name: 'Cor', value: 'Azul', color: '#1f3a5f' },
            { name: 'Tamanho', value: 'M' },
            { name: 'Tecido', value: 'Linho' },
          ],
        },
      ],
    })
  })

  it('tom fora do formato é resposta inesperada', async () => {
    for (const color of ['azul', '#12345', 'url(x)', 1])
      expect(await listed([{ name: 'Cor', value: 'Azul', color }])).toEqual({
        ok: false,
        error: { kind: 'unexpected' },
      })
  })

  it('envia o tom trocado, `null` ao apagar e nada quando não mudou', async () => {
    const { gateway, requests } = setup(status(204))
    await gateway.update(PRODUCT_ID, VARIANT_ID, {
      ...input,
      options: [
        { name: 'Cor', value: 'Azul', color: '#1f3a5f' },
        { name: 'Cor da fita', value: 'Preta', color: null },
        { name: 'Cor do fecho', value: 'Dourado' },
      ],
    })
    expect((await requests[0].json()).options).toStrictEqual([
      { name: 'Cor', value: 'Azul', color: '#1f3a5f' },
      { name: 'Cor da fita', value: 'Preta', color: null },
      { name: 'Cor do fecho', value: 'Dourado' },
    ])
  })
})
