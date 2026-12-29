import { describe, expect, it } from 'vitest'
import { createFakeIdentityGateway } from '../../identity/application/testing/fakeIdentityGateway'
import { makeStore } from '../../store/store'
import {
  createSection,
  deleteSection,
  loadCollectionOptions,
  loadHomepage,
  publishHomepage,
  reorderSections,
  saveSection,
  unpublishHomepage,
} from './homepageThunks'
import {
  collectionSummary,
  createFakeStorefrontGateway,
  homepage,
  section,
  storefrontFail,
  storefrontOk,
} from './testing/fakeStorefrontGateway'

function setup() {
  const storefrontGateway = createFakeStorefrontGateway()
  const store = makeStore({ gateway: createFakeIdentityGateway(), storefrontGateway })
  const sections = () =>
    store.getState().storefront.homepage.data?.draftSections.map((item) => item.id)
  return { store, storefrontGateway, sections }
}

const input = { kind: 'text' as const, title: null, body: 'b' }
const many = (size: number) =>
  storefrontOk(Array.from({ length: size }, (_, i) => collectionSummary({ id: `c${i}` })))

describe('thunks da homepage', () => {
  it('lê as opções até uma página incompleta, no máximo 10', async () => {
    const { store, storefrontGateway } = setup()
    storefrontGateway.respond('listCollections', ({ offset }: { offset: number }) =>
      offset === 0 ? many(100) : many(3),
    )
    await store.dispatch(loadCollectionOptions())
    expect(storefrontGateway.calls.listCollections).toHaveLength(2)
    expect(store.getState().storefront.collectionOptions.items).toHaveLength(103)
    storefrontGateway.respond('listCollections', many(100))
    await store.dispatch(loadCollectionOptions())
    expect(storefrontGateway.calls.listCollections).toHaveLength(12)
  })

  it('acrescenta, substitui e remove seções; ordem e publicação trocam a homepage', async () => {
    const { store, storefrontGateway, sections } = setup()
    storefrontGateway.respond(
      'getHomepage',
      storefrontOk(homepage({ draftSections: [section({ id: 'a' })] })),
    )
    await store.dispatch(loadHomepage())
    storefrontGateway.respond('createSection', storefrontOk(section({ id: 'b' })))
    await store.dispatch(createSection(input))
    expect(sections()).toEqual(['a', 'b'])
    storefrontGateway.respond('saveSection', storefrontOk(section({ id: 'a', title: 'Novo' })))
    await store.dispatch(saveSection({ id: 'a', input }))
    expect(store.getState().storefront.homepage.data?.draftSections[0]).toMatchObject({
      title: 'Novo',
    })
    await store.dispatch(deleteSection({ id: 'a' }))
    expect(sections()).toEqual(['b'])
    storefrontGateway.respond('reorderSections', storefrontOk(homepage()))
    await store.dispatch(reorderSections({ sectionIds: ['b'] }))
    expect(sections()).toEqual([])
    await store.dispatch(publishHomepage())
    expect(store.getState().storefront.homepage.data?.status).toBe('published')
    await store.dispatch(unpublishHomepage())
    expect(store.getState().storefront.homepage.data?.status).toBe('draft')
  })

  it('criação ambígua relê a homepage sem reenviar', async () => {
    const { store, storefrontGateway } = setup()
    storefrontGateway.respond('createSection', storefrontFail('network'))
    const result = await store.dispatch(createSection(input))
    expect(result.meta.requestStatus).toBe('rejected')
    expect(storefrontGateway.calls.createSection).toHaveLength(1)
    expect(storefrontGateway.calls.getHomepage).toHaveLength(1)
  })
})
