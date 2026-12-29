import { describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../../identity/application/credentials'
import { createHttpStorefrontGateway } from './httpStorefrontGateway'

const ID = '11111111-1111-4111-8111-111111111111'

const STATE = {
  product_id: ID,
  published: true,
  published_at: 1_798_511_878,
  catalog_status: 'active',
  visible: true,
}
const ITEM = {
  product_id: ID,
  name: 'Camiseta',
  slug: 'camiseta',
  catalog_status: 'archived',
  published_at: 1_798_511_878,
  visible: false,
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

function setup(respond: (request: Request) => Response | Promise<Response>) {
  const requests: Request[] = []
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init)
    requests.push(request)
    return respond(request)
  })
  const onUnauthorized = vi.fn(async () => false)
  const gateway = createHttpStorefrontGateway({
    baseUrl: 'http://api.test',
    credentials: createCredentialStore(),
    onUnauthorized,
    fetch,
  })
  return { gateway, requests, fetch }
}

const path = (request: Request) => {
  const url = new URL(request.url)
  return `${request.method} ${url.pathname}${url.search}`
}

describe('rotas e conversão', () => {
  it('lê o estado de publicação', async () => {
    const { gateway, requests } = setup(() => json(200, STATE))
    await expect(gateway.getPublication(ID)).resolves.toEqual({
      ok: true,
      value: {
        productId: ID,
        published: true,
        publishedAt: 1_798_511_878,
        catalogStatus: 'active',
        visible: true,
      },
    })
    expect(requests.map(path)).toEqual([`GET /api/v1/admin/storefront/products/${ID}`])
  })

  it('aceita published_at nulo quando não publicado', async () => {
    const { gateway } = setup(() =>
      json(200, { ...STATE, published: false, published_at: null, visible: false }),
    )
    await expect(gateway.getPublication(ID)).resolves.toMatchObject({
      ok: true,
      value: { published: false, publishedAt: null },
    })
  })

  it.each([
    ['publish', 'publish'],
    ['unpublish', 'unpublish'],
  ] as const)('%s envia POST uma vez, sem corpo', async (method, segment) => {
    const { gateway, requests } = setup(() => json(200, STATE))
    await expect(gateway[method](ID)).resolves.toMatchObject({ ok: true })
    expect(requests.map(path)).toEqual([`POST /api/v1/admin/storefront/products/${ID}/${segment}`])
    expect(await requests[0].text()).toBe('')
  })

  it('lista os publicados com limit e offset', async () => {
    const { gateway, requests } = setup(() => json(200, { items: [ITEM], total: 26 }))
    await expect(gateway.listPublished({ limit: 25, offset: 25 })).resolves.toEqual({
      ok: true,
      value: {
        items: [
          {
            productId: ID,
            name: 'Camiseta',
            slug: 'camiseta',
            catalogStatus: 'archived',
            publishedAt: 1_798_511_878,
            visible: false,
          },
        ],
        total: 26,
      },
    })
    expect(requests.map(path)).toEqual(['GET /api/v1/admin/storefront/products?limit=25&offset=25'])
  })
})

describe('corpo fora do contrato', () => {
  it.each([
    ['catalog_status fora do enum', { ...STATE, catalog_status: 'deleted' }],
    ['published_at texto', { ...STATE, published_at: '2026' }],
    ['published_at fracionado', { ...STATE, published_at: 1.5 }],
    ['publicado sem data', { ...STATE, published_at: null }],
    ['campo ausente', { ...STATE, visible: undefined }],
  ])('%s → unexpected', async (_, body) => {
    const { gateway } = setup(() => json(200, body))
    await expect(gateway.getPublication(ID)).resolves.toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
  })

  it.each([
    ['sem total', { items: [] }],
    ['items não é lista', { items: {}, total: 0 }],
    ['item sem data', { items: [{ ...ITEM, published_at: null }], total: 1 }],
    ['item com estado desconhecido', { items: [{ ...ITEM, catalog_status: 'x' }], total: 1 }],
  ])('lista %s → unexpected', async (_, body) => {
    const { gateway } = setup(() => json(200, body))
    await expect(gateway.listPublished({ limit: 25, offset: 0 })).resolves.toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
  })
})

describe('erros', () => {
  const body = (code: string) => ({ error: { code, message: 'x' } })

  it.each([
    ['publish', 'product_not_publishable'],
    ['unpublish', 'invalid_transition'],
  ] as const)('%s 409 %s', async (method, code) => {
    const { gateway, requests } = setup(() => json(409, body(code)))
    await expect(gateway[method](ID)).resolves.toEqual({
      ok: false,
      error: { kind: 'conflict', reason: code },
    })
    expect(requests).toHaveLength(1)
  })

  it.each([
    ['publish', 'invalid_transition'],
    ['unpublish', 'product_not_publishable'],
    ['publish', 'outro_codigo'],
  ] as const)('%s 409 %s fica só conflict', async (method, code) => {
    const { gateway } = setup(() => json(409, body(code)))
    await expect(gateway[method](ID)).resolves.toEqual({
      ok: false,
      error: { kind: 'conflict' },
    })
  })

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not_found'],
    [422, 'validation'],
    [503, 'unavailable'],
    [500, 'unexpected'],
    [429, 'unexpected'],
  ])('leitura e mutações %i → %s', async (status, kind) => {
    const { gateway } = setup(() => json(status, body('x')))
    for (const result of [
      await gateway.getPublication(ID),
      await gateway.publish(ID),
      await gateway.unpublish(ID),
    ]) {
      expect(result).toEqual({ ok: false, error: { kind } })
    }
  })

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'unexpected'],
    [422, 'validation'],
    [503, 'unavailable'],
  ])('lista %i → %s', async (status, kind) => {
    const { gateway } = setup(() => json(status, body('x')))
    await expect(gateway.listPublished({ limit: 25, offset: 0 })).resolves.toEqual({
      ok: false,
      error: { kind },
    })
  })

  it('falha de transporte → network, sem repetir a mutação', async () => {
    const { gateway, fetch } = setup(() => {
      throw new TypeError('falhou')
    })
    await expect(gateway.publish(ID)).resolves.toEqual({ ok: false, error: { kind: 'network' } })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('só as consultas repassam o sinal de cancelamento', async () => {
    const { gateway, requests } = setup(() => json(200, STATE))
    const controller = new AbortController()
    await gateway.getPublication(ID, controller.signal)
    await gateway.publish(ID)
    controller.abort()
    expect(requests[0].signal.aborted).toBe(true)
    expect(requests[1].signal.aborted).toBe(false)
  })
})
