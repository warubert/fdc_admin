import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../../identity/application/credentials'
import { createHttpCategoryGateway } from './httpCategoryGateway'

type Responder = (request: Request) => Response | Promise<Response>

const BASE = 'http://api.test/api/v1/admin/catalog/categories'
const errorBody = { error: { code: 'code', message: 'mensagem do servidor' } }
const categoryDto = {
  id: '00000000-0000-0000-0000-0000000000c1',
  name: 'Roupas',
  slug: 'roupas',
  parent_category_id: null,
}
const input = { name: 'Camisetas', slug: null, parentId: 'parent-1' }

function setup(responder: Responder, onUnauthorized = vi.fn(async () => false)) {
  const requests: Request[] = []
  const credentials = createCredentialStore()
  credentials.set('secret-token')
  const fetcher = vi.fn(async (request: Request) => {
    requests.push(request.clone())
    return responder(request)
  }) as unknown as typeof fetch
  const gateway = createHttpCategoryGateway({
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

describe('httpCategoryGateway.list', () => {
  it('consulta a página com limit e offset e traduz o transporte', async () => {
    const { gateway, requests } = setup(() =>
      Response.json([
        categoryDto,
        { ...categoryDto, id: 'c2', parent_category_id: categoryDto.id },
      ]),
    )
    const result = await gateway.list({ limit: 25, offset: 50 })
    expect(result).toEqual({
      ok: true,
      value: [
        { id: categoryDto.id, name: 'Roupas', slug: 'roupas', parentId: null },
        { id: 'c2', name: 'Roupas', slug: 'roupas', parentId: categoryDto.id },
      ],
    })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(`${BASE}?limit=25&offset=50`)
    expect(requests[0].headers.get('Authorization')).toBe('Bearer secret-token')
    expect(requests[0].credentials).not.toBe('include')
  })

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [422, 'validation'],
    [503, 'unavailable'],
    [500, 'unexpected'],
    [404, 'unexpected'],
  ])('mapeia %i', async (code, kind) => {
    const { gateway } = setup(status(code))
    expect(await gateway.list({ limit: 25, offset: 0 })).toEqual({ ok: false, error: { kind } })
  })

  it.each([
    ['objeto em vez de lista', { items: [] }],
    ['item sem slug', [{ id: 'x', name: 'X', parent_category_id: null }]],
    ['pai com tipo inválido', [{ ...categoryDto, parent_category_id: 3 }]],
    ['pai ausente', [{ id: 'x', name: 'X', slug: 'x' }]],
  ])('corpo inválido (%s) vira unexpected', async (_, body) => {
    const { gateway } = setup(() => Response.json(body))
    expect(await gateway.list({ limit: 25, offset: 0 })).toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
  })

  it('falha de rede vira network', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await gateway.list({ limit: 25, offset: 0 })).toEqual({
      ok: false,
      error: { kind: 'network' },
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
          ? Response.json([categoryDto])
          : Response.json(errorBody, { status: 401 }),
      onUnauthorized,
    )
    const result = await gateway.list({ limit: 25, offset: 0 })
    expect(result.ok).toBe(true)
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
    expect(requests).toHaveLength(2)
  })
})

describe('httpCategoryGateway.create', () => {
  it('envia o corpo em snake_case e devolve o id', async () => {
    const { gateway, requests } = setup(() => Response.json({ id: 'new-id' }, { status: 201 }))
    expect(await gateway.create(input)).toEqual({ ok: true, value: { id: 'new-id' } })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(BASE)
    expect(await requests[0].json()).toEqual({
      name: 'Camisetas',
      slug: null,
      parent_category_id: 'parent-1',
    })
  })

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not_found'],
    [409, 'conflict'],
    [422, 'validation'],
    [503, 'unavailable'],
    [500, 'unexpected'],
  ])('mapeia %i', async (code, kind) => {
    const { gateway } = setup(status(code))
    expect(await gateway.create(input)).toEqual({ ok: false, error: { kind } })
  })

  it('201 sem id vira unexpected', async () => {
    const { gateway } = setup(() => Response.json({}, { status: 201 }))
    expect(await gateway.create(input)).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })

  it('falha de rede vira network', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await gateway.create(input)).toEqual({ ok: false, error: { kind: 'network' } })
  })

  it('não repete a criação depois de 401, mesmo com a sessão renovada', async () => {
    const onUnauthorized = vi.fn(async () => {
      credentials.set('renewed-token')
      return true
    })
    const { gateway, requests, credentials } = setup(status(401), onUnauthorized)
    expect(await gateway.create(input)).toEqual({ ok: false, error: { kind: 'unauthorized' } })
    expect(requests).toHaveLength(1)
  })
})

describe('httpCategoryGateway.update', () => {
  it('envia PUT com parent_category_id nulo explícito', async () => {
    const { gateway, requests } = setup(status(204))
    const result = await gateway.update('cat-1', { name: 'Roupas', slug: null, parentId: null })
    expect(result).toEqual({ ok: true, value: undefined })
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(`${BASE}/cat-1`)
    const body = await requests[0].json()
    expect(body).toEqual({ name: 'Roupas', slug: null, parent_category_id: null })
    expect(Object.keys(body)).toContain('parent_category_id')
  })

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not_found'],
    [409, 'conflict'],
    [422, 'validation'],
    [503, 'unavailable'],
    [500, 'unexpected'],
  ])('mapeia %i', async (code, kind) => {
    const { gateway } = setup(status(code))
    expect(await gateway.update('cat-1', input)).toEqual({ ok: false, error: { kind } })
  })

  it('não repete a edição depois de 401', async () => {
    const onUnauthorized = vi.fn(async () => true)
    const { gateway, requests } = setup(status(401), onUnauthorized)
    expect(await gateway.update('cat-1', input)).toEqual({
      ok: false,
      error: { kind: 'unauthorized' },
    })
    expect(requests).toHaveLength(1)
  })
})

describe('httpCategoryGateway.remove', () => {
  it('envia DELETE para a categoria', async () => {
    const { gateway, requests } = setup(status(204))
    expect(await gateway.remove('cat-1')).toEqual({ ok: true, value: undefined })
    expect(requests[0].method).toBe('DELETE')
    expect(requests[0].url).toBe(`${BASE}/cat-1`)
  })

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not_found'],
    [409, 'conflict'],
    [503, 'unavailable'],
    [422, 'unexpected'],
    [500, 'unexpected'],
  ])('mapeia %i', async (code, kind) => {
    const { gateway } = setup(status(code))
    expect(await gateway.remove('cat-1')).toEqual({ ok: false, error: { kind } })
  })

  it('não repete a exclusão depois de 401', async () => {
    const onUnauthorized = vi.fn(async () => true)
    const { gateway, requests } = setup(status(401), onUnauthorized)
    await gateway.remove('cat-1')
    expect(requests).toHaveLength(1)
  })

  it('falha de rede vira network', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await gateway.remove('cat-1')).toEqual({ ok: false, error: { kind: 'network' } })
  })
})
