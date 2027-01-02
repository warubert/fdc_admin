import { describe, expect, it } from 'vitest'
import { stubFetch } from '../../test/stubFetch'
import { createHttpContentGateway } from './httpContentGateway'

const BASE = '/api/v1/admin/storefront/pages'
const dto = {
  id: 'p1',
  slug: 'trocas',
  draft: { title: 'T', body: 'B', seo: {}, show_in_menu: true },
  published: null,
  status: 'scheduled',
  scheduled_start_at: 10,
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
  slug: 'trocas',
  title: 'T',
  body: 'B',
  seo: { title: null, description: null },
  showInMenu: true,
}
const gateway = (...replies: Parameters<typeof stubFetch>) => {
  const stub = stubFetch(...replies)
  return { ...stub, api: createHttpContentGateway(stub.options) }
}

describe('gateway: páginas', () => {
  it('lista com situação, limite e deslocamento', async () => {
    const { api, sent } = gateway({ body: { items: [dto] } })
    const result = await api.listPages({ status: 'draft', limit: 25, offset: 50 })
    expect(sent[0]).toMatchObject({
      method: 'GET',
      path: `${BASE}?status=draft&limit=25&offset=50`,
    })
    expect(result).toMatchObject({
      ok: true,
      value: [{ id: 'p1', status: 'scheduled', isLive: false, scheduledStartAt: 10 }],
    })
  })

  it.each([
    ['status', { ...dto, status: 'x' }],
    ['is_live', { ...dto, is_live: 'x' }],
    ['show_in_menu', { ...dto, draft: { ...dto.draft, show_in_menu: 'x' } }],
    ['janela', { ...dto, scheduled_start_at: 'x' }],
  ])('recusa %s fora do contrato', async (_, body) => {
    const { api } = gateway({ body })
    expect(await api.getPage('p1')).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })

  it('lê a escolha do menu; de um backend anterior, fora do menu', async () => {
    const before = { title: 'T', body: 'B', seo: {} }
    const { api } = gateway({ body: { ...dto, published: before } })
    expect(await api.getPage('p1')).toMatchObject({
      ok: true,
      value: { draft: { showInMenu: true }, published: { showInMenu: false } },
    })
  })

  it('cria, salva, publica, agenda, retira e exclui nas rotas certas', async () => {
    const { api, sent } = gateway(
      { status: 201, body: dto },
      { body: dto },
      { body: dto },
      { body: dto },
      { body: dto },
      { status: 204 },
    )
    expect((await api.createPage(input)).ok).toBe(true)
    expect((await api.savePage('p1', input)).ok).toBe(true)
    expect((await api.publishPage('p1')).ok).toBe(true)
    expect((await api.schedulePage('p1', { startsAt: 10, endsAt: null })).ok).toBe(true)
    expect((await api.unpublishPage('p1')).ok).toBe(true)
    expect((await api.deletePage('p1')).ok).toBe(true)
    expect(sent.map(({ method, path }) => `${method} ${path}`)).toEqual([
      `POST ${BASE}`,
      `PUT ${BASE}/p1`,
      `POST ${BASE}/p1/publish`,
      `POST ${BASE}/p1/schedule`,
      `POST ${BASE}/p1/unpublish`,
      `DELETE ${BASE}/p1`,
    ])
    const { showInMenu, ...rest } = input
    expect(JSON.parse(sent[0].text)).toEqual({ ...rest, show_in_menu: showInMenu })
    expect(JSON.parse(sent[3].text)).toEqual({ starts_at: 10, ends_at: null })
  })

  it.each([
    ['createPage', 'page_slug_taken'],
    ['savePage', 'page_slug_locked'],
    ['deletePage', 'content_published'],
    ['unpublishPage', 'invalid_transition'],
  ] as const)('%s reconhece %s', async (method, code) => {
    const { api } = gateway({ status: 409, body: { error: { code, message: 'x' } } })
    const result =
      method === 'createPage'
        ? await api.createPage(input)
        : method === 'savePage'
          ? await api.savePage('p1', input)
          : await api[method]('p1')
    expect(result).toEqual({ ok: false, error: { kind: 'conflict', reason: code } })
  })
})
