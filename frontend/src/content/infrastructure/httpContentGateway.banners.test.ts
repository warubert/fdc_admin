import { describe, expect, it, vi } from 'vitest'
import { stubFetch } from '../../test/stubFetch'
import { createHttpContentGateway } from './httpContentGateway'

const BASE = '/api/v1/admin/storefront/banners'
const image = { id: 'i1', content_type: 'image/webp', size_bytes: 3, uploaded_at: 10 }
const dto = {
  id: 'b1',
  placement: 'home_secondary',
  sort_order: 2,
  has_image: true,
  draft: { title: 'T', subtitle: null, target_url: '/x', image },
  published: null,
  status: 'draft',
  scheduled_start_at: null,
  scheduled_end_at: null,
  is_live: false,
  published_at: null,
  published_by_user_id: null,
  unpublished_at: null,
  unpublished_by_user_id: null,
  created_at: 1,
  updated_at: 2,
}
const input = {
  placement: 'home_hero' as const,
  sortOrder: 1,
  title: 'T',
  subtitle: null,
  targetUrl: null,
}
const gateway = (...replies: Parameters<typeof stubFetch>) => {
  const stub = stubFetch(...replies)
  return { ...stub, api: createHttpContentGateway(stub.options) }
}

describe('gateway: banners', () => {
  it('lista com os filtros e converte', async () => {
    const { api, sent } = gateway({ body: { items: [dto] } })
    const result = await api.listBanners({
      status: 'draft',
      placement: 'home_hero',
      limit: 25,
      offset: 0,
    })
    expect(sent[0].path).toBe(`${BASE}?status=draft&placement=home_hero&limit=25&offset=0`)
    expect(result).toMatchObject({
      ok: true,
      value: [
        {
          id: 'b1',
          placement: 'home_secondary',
          sortOrder: 2,
          hasImage: true,
          draft: { targetUrl: '/x', image: { id: 'i1', contentType: 'image/webp' } },
        },
      ],
    })
  })

  it.each([
    ['placement', { ...dto, placement: 'x' }],
    ['has_image', { ...dto, has_image: 1 }],
    ['status', { ...dto, status: 'x' }],
  ])('recusa %s fora do contrato', async (_, body) => {
    const { api } = gateway({ body })
    expect(await api.getBanner('b1')).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })

  it('usa as rotas das onze operações', async () => {
    const { api, sent } = gateway(
      { status: 201, body: dto },
      { body: dto },
      { body: dto },
      { body: dto },
      { body: dto },
      { status: 204 },
      { blob: new Blob(['x']) },
      { body: image },
      { status: 204 },
    )
    await api.createBanner(input)
    await api.saveBanner('b1', input)
    await api.publishBanner('b1')
    await api.scheduleBanner('b1', { startsAt: 1, endsAt: 2 })
    await api.unpublishBanner('b1')
    expect(await api.deleteBanner('b1')).toEqual({ ok: true, value: undefined })
    expect((await api.downloadBannerImage('b1')).ok).toBe(true)
    expect((await api.uploadBannerImage('b1', new Blob(['z'], { type: 'image/png' }))).ok).toBe(
      true,
    )
    expect((await api.removeBannerImage('b1')).ok).toBe(true)
    expect(sent.map(({ method, path }) => `${method} ${path}`)).toEqual([
      `POST ${BASE}`,
      `PUT ${BASE}/b1`,
      `POST ${BASE}/b1/publish`,
      `POST ${BASE}/b1/schedule`,
      `POST ${BASE}/b1/unpublish`,
      `DELETE ${BASE}/b1`,
      `GET ${BASE}/b1/image`,
      `PUT ${BASE}/b1/image`,
      `DELETE ${BASE}/b1/image`,
    ])
    expect(JSON.parse(sent[0].text)).toEqual({
      placement: 'home_hero',
      sort_order: 1,
      title: 'T',
      subtitle: null,
      target_url: null,
    })
    expect(sent[7].text).toBe('z')
  })

  it.each([
    ['publishBanner', 'banner_image_required', 409, 'conflict'],
    ['deleteBanner', 'content_published', 409, 'conflict'],
    ['unpublishBanner', 'invalid_transition', 409, 'conflict'],
    ['uploadBannerImage', 'photo_too_large', 422, 'validation'],
    ['uploadBannerImage', 'unsupported_photo_type', 422, 'validation'],
  ] as const)('%s reconhece %s', async (method, code, status, kind) => {
    const { api } = gateway({ status, body: { error: { code, message: 'x' } } })
    const result =
      method === 'uploadBannerImage'
        ? await api.uploadBannerImage('b1', new Blob(['x']))
        : await api[method]('b1')
    expect(result).toEqual({ ok: false, error: { kind, reason: code } })
  })

  it('a criação nunca é repetida, nem após renovar a sessão', async () => {
    const stub = stubFetch({ status: 401 })
    const onUnauthorized = vi.fn(async () => {
      stub.options.credentials.set('novo')
      return true
    })
    await createHttpContentGateway({ ...stub.options, onUnauthorized }).createBanner(input)
    expect(stub.sent).toHaveLength(1)
  })
})
