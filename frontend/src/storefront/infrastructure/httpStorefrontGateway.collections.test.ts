import { describe, expect, it } from 'vitest'
import { stubFetch } from '../../test/stubFetch'
import { createHttpStorefrontGateway } from './httpStorefrontGateway'

const BASE = '/api/v1/admin/storefront/collections'
const trail = {
  published_at: null,
  published_by_user_id: null,
  unpublished_at: null,
  unpublished_by_user_id: null,
  created_at: 1,
  updated_at: 2,
}
const dto = {
  id: 'c1',
  name: 'Verão',
  slug: 'verao',
  description: null,
  product_ids: ['a', 'b'],
  status: 'draft',
  ...trail,
}
const summary = { ...dto, product_ids: undefined, product_count: 2 }
const input = { name: 'Verão', slug: 'verao', description: null }
const gateway = (...replies: Parameters<typeof stubFetch>) => {
  const stub = stubFetch(...replies)
  return { ...stub, api: createHttpStorefrontGateway(stub.options) }
}

describe('gateway: coleções', () => {
  it('lista e lê', async () => {
    const { api, sent } = gateway({ body: { items: [summary] } }, { body: dto })
    expect(await api.listCollections({ status: 'published', limit: 25, offset: 0 })).toMatchObject({
      ok: true,
      value: [{ id: 'c1', productCount: 2, status: 'draft' }],
    })
    expect(await api.getCollection('c1')).toMatchObject({
      ok: true,
      value: { productIds: ['a', 'b'] },
    })
    expect(sent.map((request) => request.path)).toEqual([
      `${BASE}?status=published&limit=25&offset=0`,
      `${BASE}/c1`,
    ])
  })

  it('recusa corpo fora do contrato', async () => {
    const { api } = gateway({ body: { ...dto, product_ids: [1] } })
    expect(await api.getCollection('c1')).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })

  it('usa as rotas das mutações e envia a ordem inteira', async () => {
    const { api, sent } = gateway(
      { status: 201, body: dto },
      { body: dto },
      { body: dto },
      { body: dto },
      { body: dto },
      { body: dto },
      { body: dto },
      { status: 204 },
    )
    await api.createCollection(input)
    await api.saveCollection('c1', input)
    await api.publishCollection('c1')
    await api.unpublishCollection('c1')
    await api.addCollectionProduct('c1', 'a')
    await api.removeCollectionProduct('c1', 'a')
    await api.reorderCollectionProducts('c1', ['b', 'a'])
    expect(await api.deleteCollection('c1')).toEqual({ ok: true, value: undefined })
    expect(sent.map(({ method, path }) => `${method} ${path}`)).toEqual([
      `POST ${BASE}`,
      `PUT ${BASE}/c1`,
      `POST ${BASE}/c1/publish`,
      `POST ${BASE}/c1/unpublish`,
      `POST ${BASE}/c1/products`,
      `DELETE ${BASE}/c1/products/a`,
      `PUT ${BASE}/c1/products/order`,
      `DELETE ${BASE}/c1`,
    ])
    expect(JSON.parse(sent[4].text)).toEqual({ product_id: 'a' })
    expect(JSON.parse(sent[6].text)).toEqual({ product_ids: ['b', 'a'] })
  })

  it.each([
    ['createCollection', 'collection_slug_taken'],
    ['saveCollection', 'collection_slug_locked'],
    ['deleteCollection', 'collection_in_use'],
    ['addCollectionProduct', 'collection_product_duplicate'],
    ['unpublishCollection', 'invalid_transition'],
  ] as const)('%s reconhece %s', async (method, code) => {
    const { api } = gateway({ status: 409, body: { error: { code, message: 'x' } } })
    const calls = {
      createCollection: () => api.createCollection(input),
      saveCollection: () => api.saveCollection('c1', input),
      deleteCollection: () => api.deleteCollection('c1'),
      addCollectionProduct: () => api.addCollectionProduct('c1', 'a'),
      unpublishCollection: () => api.unpublishCollection('c1'),
    }
    expect(await calls[method]()).toEqual({
      ok: false,
      error: { kind: 'conflict', reason: code },
    })
  })

  it('429 traz a espera', async () => {
    const { api } = gateway({ status: 429, headers: { 'Retry-After': '9' } })
    expect(await api.getCollection('c1')).toEqual({
      ok: false,
      error: { kind: 'unavailable', retryAfterSeconds: 9 },
    })
  })
})
