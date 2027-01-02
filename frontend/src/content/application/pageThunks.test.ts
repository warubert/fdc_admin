import { describe, expect, it } from 'vitest'
import { createFakeIdentityGateway } from '../../identity/application/testing/fakeIdentityGateway'
import { makeStore } from '../../store/store'
import {
  contentFail,
  contentOk,
  createFakeContentGateway,
  page,
  PAGE_ID,
  publishedPage,
} from './testing/fakeContentGateway'
import {
  createPage,
  deletePage,
  loadPage,
  loadPages,
  publishPage,
  savePage,
  schedulePage,
  unpublishPage,
} from './pageThunks'

function setup() {
  const contentGateway = createFakeContentGateway()
  const store = makeStore({ gateway: createFakeIdentityGateway(), contentGateway })
  return { store, contentGateway, content: () => store.getState().content }
}

const input = {
  slug: 's',
  title: 't',
  body: 'b',
  seo: { title: null, description: null },
  showInMenu: false,
}

describe('thunks de páginas', () => {
  it('lê a lista com página e filtro', async () => {
    const { store, contentGateway, content } = setup()
    contentGateway.respond('listPages', contentOk([page()]))
    await store.dispatch(loadPages({ status: 'draft', page: 3 }))
    expect(contentGateway.calls.listPages[0][0]).toEqual({
      status: 'draft',
      limit: 25,
      offset: 50,
    })
    expect(content().pages.items).toEqual([page()])
    expect(content().pages.query).toEqual({ status: 'draft', page: 3 })
  })

  it('aplica o recurso devolvido por cada mutação', async () => {
    const { store, contentGateway, content } = setup()
    await store.dispatch(loadPage({ id: PAGE_ID }))
    contentGateway.respond('savePage', contentOk(page({ slug: 'novo' })))
    await store.dispatch(savePage({ id: PAGE_ID, input }))
    expect(content().page.data?.slug).toBe('novo')
    await store.dispatch(publishPage({ id: PAGE_ID }))
    expect(content().page.data?.status).toBe('published')
    await store.dispatch(schedulePage({ id: PAGE_ID, schedule: { startsAt: 1, endsAt: null } }))
    expect(content().page.data?.status).toBe('scheduled')
    await store.dispatch(unpublishPage({ id: PAGE_ID }))
    expect(content().page.data?.status).toBe('draft')
    await store.dispatch(deletePage({ id: PAGE_ID }))
    expect(content().page.data).toBeNull()
  })

  it('relê a página no 409 invalid_transition', async () => {
    const { store, contentGateway, content } = setup()
    contentGateway.respond('getPage', contentOk(publishedPage()))
    await store.dispatch(loadPage({ id: PAGE_ID }))
    contentGateway.respond(
      'unpublishPage',
      contentFail('conflict', { reason: 'invalid_transition' }),
    )
    contentGateway.respond('getPage', contentOk(page()))
    const result = await store.dispatch(unpublishPage({ id: PAGE_ID }))
    expect(result.meta.requestStatus).toBe('rejected')
    expect(contentGateway.calls.getPage).toHaveLength(2)
    expect(content().page.data?.status).toBe('draft')
  })

  it('criação ambígua não é repetida', async () => {
    const { store, contentGateway } = setup()
    contentGateway.respond('createPage', contentFail('network'))
    await store.dispatch(createPage(input))
    expect(contentGateway.calls.createPage).toHaveLength(1)
  })
})
