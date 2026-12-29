import { describe, expect, it, vi } from 'vitest'
import { stubFetch } from '../../test/stubFetch'
import { createHttpStorefrontGateway } from './httpStorefrontGateway'

const BASE = '/api/v1/admin/storefront/homepage'
const sections = [
  { id: 's1', position: 0, kind: 'hero_banners', banner_placement: 'home_hero' },
  { id: 's2', position: 1, kind: 'featured_collection', collection_id: 'c1' },
  { id: 's3', position: 2, kind: 'featured_products', product_ids: ['a'], title: 'T' },
  { id: 's4', position: 3, kind: 'text', title: null, body: 'b' },
]
const dto = {
  draft_sections: sections,
  published_sections: [],
  status: 'draft',
  published_at: null,
  published_by_user_id: null,
  unpublished_at: null,
  unpublished_by_user_id: null,
}
const gateway = (...replies: Parameters<typeof stubFetch>) => {
  const stub = stubFetch(...replies)
  return { ...stub, api: createHttpStorefrontGateway(stub.options) }
}

describe('gateway: homepage', () => {
  it('converte os quatro tipos', async () => {
    const { api } = gateway({ body: dto })
    const result = await api.getHomepage()
    expect(result.ok && result.value.draftSections).toEqual([
      { id: 's1', position: 0, kind: 'hero_banners', bannerPlacement: 'home_hero' },
      { id: 's2', position: 1, kind: 'featured_collection', collectionId: 'c1', title: null },
      { id: 's3', position: 2, kind: 'featured_products', productIds: ['a'], title: 'T' },
      { id: 's4', position: 3, kind: 'text', title: null, body: 'b' },
    ])
  })

  it('tipo desconhecido é inesperado', async () => {
    const { api } = gateway({
      body: { ...dto, draft_sections: [{ id: 's', position: 0, kind: 'video' }] },
    })
    expect(await api.getHomepage()).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })

  it('usa as rotas e os corpos', async () => {
    const { api, sent } = gateway(
      { status: 201, body: sections[3] },
      { body: sections[1] },
      { status: 204 },
      { body: dto },
      { body: dto },
      { body: dto },
    )
    await api.createSection({ kind: 'text', title: null, body: 'b' })
    await api.saveSection('s2', { kind: 'featured_collection', collectionId: 'c1', title: null })
    expect(await api.deleteSection('s1')).toEqual({ ok: true, value: undefined })
    await api.reorderSections(['s2', 's1'])
    await api.publishHomepage()
    await api.unpublishHomepage()
    expect(sent.map(({ method, path }) => `${method} ${path}`)).toEqual([
      `POST ${BASE}/sections`,
      `PUT ${BASE}/sections/s2`,
      `DELETE ${BASE}/sections/s1`,
      `PUT ${BASE}/sections/order`,
      `POST ${BASE}/publish`,
      `POST ${BASE}/unpublish`,
    ])
    expect(JSON.parse(sent[1].text)).toEqual({
      kind: 'featured_collection',
      collection_id: 'c1',
      title: null,
    })
    expect(JSON.parse(sent[3].text)).toEqual({ section_ids: ['s2', 's1'] })
  })

  it.each([
    ['publishHomepage', 'homepage_empty'],
    ['unpublishHomepage', 'invalid_transition'],
  ] as const)('%s reconhece %s', async (method, code) => {
    const { api } = gateway({ status: 409, body: { error: { code, message: 'x' } } })
    expect(await api[method]()).toEqual({ ok: false, error: { kind: 'conflict', reason: code } })
  })

  it('404 na criação e nunca repete', async () => {
    const stub = stubFetch({ status: 404 })
    const api = createHttpStorefrontGateway(stub.options)
    expect(await api.createSection({ kind: 'text', title: null, body: 'b' })).toEqual({
      ok: false,
      error: { kind: 'not_found' },
    })
    const expired = stubFetch({ status: 401 })
    const onUnauthorized = vi.fn(async () => {
      expired.options.credentials.set('novo')
      return true
    })
    await createHttpStorefrontGateway({ ...expired.options, onUnauthorized }).createSection({
      kind: 'text',
      title: null,
      body: 'b',
    })
    expect(expired.sent).toHaveLength(1)
  })
})
