import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../../identity/application/credentials'
import type { CatalogErrorKind } from '../domain/category'
import { createHttpProductGateway } from './httpProductGateway'

type Responder = (request: Request) => Response | Promise<Response>

const PRODUCTS = 'http://api.test/api/v1/admin/catalog/products'
const PRODUCT_ID = '00000000-0000-0000-0000-0000000000p1'
const ITEM = `${PRODUCTS}/${PRODUCT_ID}`
const errorBody = { error: { code: 'code', message: 'mensagem do servidor' } }
const productDto = {
  id: PRODUCT_ID,
  name: 'Camiseta básica',
  slug: 'camiseta-basica',
  description: 'Algodão orgânico.',
  price: '89.90',
  currency: 'BRL',
  status: 'draft',
  variant_count: 0,
  photo: null,
  requires_height: false,
  package: { weight_grams: 300, height_cm: 4, width_cm: 25, length_cm: 30 },
}
const product = {
  id: PRODUCT_ID,
  name: 'Camiseta básica',
  slug: 'camiseta-basica',
  description: 'Algodão orgânico.',
  price: '89.90',
  status: 'draft',
  activeVariantCount: 0,
  photo: null,
  requiresHeight: false,
  package: { weightGrams: 300, heightCm: 4, widthCm: 25, lengthCm: 30 },
}
const photoDto = { content_type: 'image/png', size_bytes: 2048, updated_at: '2026-12-27T12:00:00Z' }
const categoryDto = {
  id: '00000000-0000-0000-0000-0000000000c1',
  name: 'Roupas',
  slug: 'roupas',
  parent_category_id: null,
}
const input = {
  name: 'Camiseta',
  slug: null,
  description: null,
  price: null,
  requiresHeight: false,
  package: null,
}

function setup(responder: Responder, onUnauthorized = vi.fn(async () => false)) {
  const requests: Request[] = []
  const credentials = createCredentialStore()
  credentials.set('secret-token')
  const fetcher = vi.fn(async (request: Request) => {
    requests.push(request.clone())
    return responder(request)
  }) as unknown as typeof fetch
  const gateway = createHttpProductGateway({
    baseUrl: 'http://api.test/',
    credentials,
    onUnauthorized,
    fetch: fetcher,
  })
  return { gateway, requests, credentials, onUnauthorized }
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

type Gateway = ReturnType<typeof createHttpProductGateway>
type Operation = (gateway: Gateway) => Promise<unknown>

const OPERATIONS: Record<string, Operation> = {
  list: (gateway) => gateway.list({ limit: 25, offset: 0, status: null }),
  get: (gateway) => gateway.get(PRODUCT_ID),
  create: (gateway) => gateway.create(input),
  update: (gateway) => gateway.update(PRODUCT_ID, input),
  activate: (gateway) => gateway.activate(PRODUCT_ID),
  archive: (gateway) => gateway.archive(PRODUCT_ID),
  listCategories: (gateway) => gateway.listCategories(PRODUCT_ID),
  replaceCategories: (gateway) => gateway.replaceCategories(PRODUCT_ID, ['c1']),
}

/** data-model.md → CatalogError (ampliado): status documentados por operação. */
const STATUS_MAP: Record<string, Partial<Record<number, CatalogErrorKind>>> = {
  list: { 401: 'unauthorized', 403: 'forbidden', 422: 'validation', 503: 'unavailable' },
  get: { 401: 'unauthorized', 403: 'forbidden', 404: 'not_found', 503: 'unavailable' },
  create: {
    401: 'unauthorized',
    403: 'forbidden',
    409: 'conflict',
    422: 'validation',
    503: 'unavailable',
  },
  update: {
    401: 'unauthorized',
    403: 'forbidden',
    404: 'not_found',
    409: 'conflict',
    422: 'validation',
    503: 'unavailable',
  },
  activate: {
    401: 'unauthorized',
    403: 'forbidden',
    404: 'not_found',
    422: 'validation',
    503: 'unavailable',
  },
  archive: { 401: 'unauthorized', 403: 'forbidden', 404: 'not_found', 503: 'unavailable' },
  listCategories: { 401: 'unauthorized', 403: 'forbidden', 404: 'not_found', 503: 'unavailable' },
  replaceCategories: {
    401: 'unauthorized',
    403: 'forbidden',
    404: 'not_found',
    422: 'validation',
    503: 'unavailable',
  },
}

const ALL_STATUSES = [401, 403, 404, 409, 422, 500, 503]

const statusCases = Object.entries(STATUS_MAP).flatMap(([operation, map]) =>
  ALL_STATUSES.map((code) => [operation, code, map[code] ?? 'unexpected'] as const),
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
  it('consulta com limit e offset, sem status em "Todos", e traduz o transporte', async () => {
    const { gateway, requests } = setup(() =>
      Response.json([productDto, { ...productDto, id: 'p2', status: 'active', variant_count: 3 }]),
    )
    const result = await gateway.list({ limit: 25, offset: 50, status: null })
    expect(result).toEqual({
      ok: true,
      value: [product, { ...product, id: 'p2', status: 'active', activeVariantCount: 3 }],
    })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(`${PRODUCTS}?limit=25&offset=50`)
    expect(requests[0].headers.get('Authorization')).toBe('Bearer secret-token')
    expect(requests[0].credentials).not.toBe('include')
  })

  it('envia o filtro de estado quando há', async () => {
    const { gateway, requests } = setup(() => Response.json([]))
    await gateway.list({ limit: 25, offset: 0, status: 'archived' })
    expect(requests[0].url).toBe(`${PRODUCTS}?limit=25&offset=0&status=archived`)
  })

  it.each([
    ['objeto em vez de lista', { items: [] }],
    ['estado fora do enum', [{ ...productDto, status: 'published' }]],
    ['contagem ausente', [{ id: 'x', name: 'X', slug: 'x', status: 'draft' }]],
    ['contagem com tipo inválido', [{ ...productDto, variant_count: '1' }]],
    ['slug ausente', [{ id: 'x', name: 'X', status: 'draft', variant_count: 0 }]],
    ['altura ausente', [{ ...productDto, requires_height: undefined }]],
    ['altura com tipo inválido', [{ ...productDto, requires_height: 'true' }]],
    ['medidas ausentes', [{ ...productDto, package: undefined }]],
    ['medidas incompletas', [{ ...productDto, package: { weight_grams: 300 } }]],
  ])('corpo inválido (%s) vira unexpected', async (_, body) => {
    const { gateway } = setup(() => Response.json(body))
    expect(await gateway.list({ limit: 25, offset: 0, status: null })).toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
  })

  it('repete a consulta uma vez depois de renovar a sessão', async () => {
    const onUnauthorized = vi.fn(async () => {
      credentials.set('renewed-token')
      return true
    })
    const { gateway, requests, credentials } = setup(
      (request) =>
        request.headers.get('Authorization') === 'Bearer renewed-token'
          ? Response.json([productDto])
          : Response.json(errorBody, { status: 401 }),
      onUnauthorized,
    )
    const result = await gateway.list({ limit: 25, offset: 0, status: null })
    expect(result.ok).toBe(true)
    expect(requests).toHaveLength(2)
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })
})

describe('get', () => {
  it('lê um produto pelo id', async () => {
    const { gateway, requests } = setup(() => Response.json(productDto))
    expect(await gateway.get(PRODUCT_ID)).toEqual({ ok: true, value: product })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(ITEM)
  })

  it('traz os metadados da foto', async () => {
    const { gateway } = setup(() => Response.json({ ...productDto, photo: photoDto }))
    expect(await gateway.get(PRODUCT_ID)).toEqual({
      ok: true,
      value: {
        ...product,
        photo: { contentType: 'image/png', sizeBytes: 2048, updatedAt: '2026-12-27T12:00:00Z' },
      },
    })
  })

  it.each([
    ['lista em vez de objeto', [productDto]],
    ['estado fora do enum', { ...productDto, status: 'x' }],
    ['nome ausente', { ...productDto, name: undefined }],
    ['foto ausente', { ...productDto, photo: undefined }],
    ['foto com tipo desconhecido', { ...productDto, photo: { ...photoDto, content_type: 'gif' } }],
  ])('corpo inválido (%s) vira unexpected', async (_, body) => {
    const { gateway } = setup(() => Response.json(body))
    expect(await gateway.get(PRODUCT_ID)).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })

  it('repete depois de renovar a sessão', async () => {
    const onUnauthorized = vi.fn(async () => {
      credentials.set('renewed-token')
      return true
    })
    const { gateway, requests, credentials } = setup(
      (request) =>
        request.headers.get('Authorization') === 'Bearer renewed-token'
          ? Response.json(productDto)
          : Response.json(errorBody, { status: 401 }),
      onUnauthorized,
    )
    expect((await gateway.get(PRODUCT_ID)).ok).toBe(true)
    expect(requests).toHaveLength(2)
  })
})

describe('create', () => {
  it('envia nome, slug, descrição e preço (texto) e devolve o id', async () => {
    const { gateway, requests } = setup(() => Response.json({ id: 'new-id' }, { status: 201 }))
    expect(
      await gateway.create({
        name: 'Camiseta',
        slug: 'cam',
        description: 'Macia',
        price: '89.9',
        requiresHeight: true,
        package: { weightGrams: 300, heightCm: 4, widthCm: 25, lengthCm: 30 },
      }),
    ).toEqual({ ok: true, value: { id: 'new-id' } })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(PRODUCTS)
    expect(await requests[0].json()).toEqual({
      name: 'Camiseta',
      slug: 'cam',
      description: 'Macia',
      price: '89.9',
      requires_height: true,
      package: { weight_grams: 300, height_cm: 4, width_cm: 25, length_cm: 30 },
    })
  })

  it('slug, descrição e preço nulos vão como null', async () => {
    const { gateway, requests } = setup(() => Response.json({ id: 'new-id' }, { status: 201 }))
    await gateway.create(input)
    expect(await requests[0].json()).toEqual({
      name: 'Camiseta',
      slug: null,
      description: null,
      price: null,
      requires_height: false,
      package: null,
    })
  })

  it('409 de slug vira conflito sem reason', async () => {
    const { gateway } = setup(() =>
      Response.json({ error: { code: 'conflict', message: 'x' } }, { status: 409 }),
    )
    expect(await gateway.create(input)).toEqual({ ok: false, error: { kind: 'conflict' } })
  })

  it('201 sem id vira unexpected', async () => {
    const { gateway } = setup(() => Response.json({}, { status: 201 }))
    expect(await gateway.create(input)).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })

  it('401 não é repetido mesmo com a sessão renovada', async () => {
    const onUnauthorized = vi.fn(async () => true)
    const { gateway, requests } = setup(status(401), onUnauthorized)
    expect(await gateway.create(input)).toEqual({ ok: false, error: { kind: 'unauthorized' } })
    expect(requests).toHaveLength(1)
  })
})

describe('update', () => {
  it('leva as medidas no PUT', async () => {
    const { gateway, requests } = setup(status(204))
    await gateway.update(PRODUCT_ID, { ...input, package: product.package })
    expect((await requests[0].json()).package).toEqual(productDto.package)
  })

  it('envia PUT com todos os campos, inclusive os nulos (substitui tudo)', async () => {
    const { gateway, requests } = setup(status(204))
    expect(await gateway.update(PRODUCT_ID, { ...input, name: 'Nova' })).toEqual({
      ok: true,
      value: undefined,
    })
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(ITEM)
    expect(await requests[0].json()).toEqual({
      name: 'Nova',
      slug: null,
      description: null,
      price: null,
      requires_height: false,
      package: null,
    })
  })

  it('409 active_variant_needs_price traz o motivo; outro 409 é conflito de slug', async () => {
    const code = (value: string) => () =>
      Response.json({ error: { code: value, message: 'x' } }, { status: 409 })
    expect(
      await setup(code('active_variant_needs_price')).gateway.update(PRODUCT_ID, input),
    ).toEqual({ ok: false, error: { kind: 'conflict', reason: 'active_variant_needs_price' } })
    expect(await setup(code('conflict')).gateway.update(PRODUCT_ID, input)).toEqual({
      ok: false,
      error: { kind: 'conflict' },
    })
  })

  it('401 não é repetido', async () => {
    const { gateway, requests } = setup(
      status(401),
      vi.fn(async () => true),
    )
    await gateway.update(PRODUCT_ID, input)
    expect(requests).toHaveLength(1)
  })
})

describe('activate', () => {
  it('422 product_needs_price traz o motivo; outro 422 é falta de variante ativa', async () => {
    const code = (value: string) => () =>
      Response.json({ error: { code: value, message: 'x' } }, { status: 422 })
    expect(await setup(code('product_needs_price')).gateway.activate(PRODUCT_ID)).toEqual({
      ok: false,
      error: { kind: 'validation', reason: 'product_needs_price' },
    })
    expect(await setup(code('validation_error')).gateway.activate(PRODUCT_ID)).toEqual({
      ok: false,
      error: { kind: 'validation' },
    })
  })
})

describe('activate e archive', () => {
  it.each([
    ['activate', `${ITEM}/activate`],
    ['archive', `${ITEM}/archive`],
  ] as const)('%s envia POST sem corpo', async (operation, url) => {
    const { gateway, requests } = setup(status(204))
    expect(await gateway[operation](PRODUCT_ID)).toEqual({ ok: true, value: undefined })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(url)
  })

  it.each(['activate', 'archive'] as const)('%s: 401 não é repetido', async (operation) => {
    const { gateway, requests } = setup(
      status(401),
      vi.fn(async () => true),
    )
    await gateway[operation](PRODUCT_ID)
    expect(requests).toHaveLength(1)
  })
})

describe('listCategories', () => {
  it('lê a lista completa e traduz o transporte', async () => {
    const { gateway, requests } = setup(() => Response.json([categoryDto]))
    expect(await gateway.listCategories(PRODUCT_ID)).toEqual({
      ok: true,
      value: [{ id: categoryDto.id, name: 'Roupas', slug: 'roupas', parentId: null }],
    })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(`${ITEM}/categories`)
  })

  it('corpo inválido vira unexpected', async () => {
    const { gateway } = setup(() => Response.json([{ id: 'x' }]))
    expect(await gateway.listCategories(PRODUCT_ID)).toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
  })
})

describe('replaceCategories', () => {
  it('envia PUT com a lista completa', async () => {
    const { gateway, requests } = setup(status(204))
    expect(await gateway.replaceCategories(PRODUCT_ID, ['c2', 'c1'])).toEqual({
      ok: true,
      value: undefined,
    })
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(`${ITEM}/categories`)
    expect(await requests[0].json()).toEqual({ category_ids: ['c2', 'c1'] })
  })

  it('lista vazia remove todas', async () => {
    const { gateway, requests } = setup(status(204))
    await gateway.replaceCategories(PRODUCT_ID, [])
    expect(await requests[0].json()).toEqual({ category_ids: [] })
  })

  it('401 não é repetido', async () => {
    const { gateway, requests } = setup(
      status(401),
      vi.fn(async () => true),
    )
    await gateway.replaceCategories(PRODUCT_ID, [])
    expect(requests).toHaveLength(1)
  })
})
