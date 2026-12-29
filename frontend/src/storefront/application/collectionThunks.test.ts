import { describe, expect, it, vi } from 'vitest'
import { createFakeIdentityGateway } from '../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../identity/application/thunks'
import { tenantContextReset } from '../../identity/state/events'
import { makeStore } from '../../store/store'
import {
  addCollectionProduct,
  createCollection,
  deleteCollection,
  loadCollection,
  loadCollections,
  publishCollection,
  removeCollectionProduct,
  reorderCollectionProducts,
  saveCollection,
  unpublishCollection,
} from './collectionThunks'
import {
  collection,
  COLLECTION_ID,
  collectionSummary,
  createFakeStorefrontGateway,
  storefrontFail,
  storefrontOk,
} from './testing/fakeStorefrontGateway'

const id = COLLECTION_ID
const input = { name: 'n', slug: 's', description: null }

function setup() {
  const storefrontGateway = createFakeStorefrontGateway()
  const identity = createFakeIdentityGateway()
  const store = makeStore({ gateway: identity, storefrontGateway })
  return {
    store,
    storefrontGateway,
    identity,
    data: () => store.getState().storefront.collection.data,
  }
}

describe('thunks de coleções', () => {
  it('lê a lista com página e filtro', async () => {
    const { store, storefrontGateway } = setup()
    storefrontGateway.respond('listCollections', storefrontOk([collectionSummary()]))
    await store.dispatch(loadCollections({ status: 'draft', page: 2 }))
    expect(storefrontGateway.calls.listCollections[0][0]).toEqual({
      status: 'draft',
      limit: 25,
      offset: 25,
    })
    expect(store.getState().storefront.collections.items).toHaveLength(1)
  })

  it('aplica a coleção devolvida', async () => {
    const { store, storefrontGateway, data } = setup()
    await store.dispatch(loadCollection({ id }))
    const reply = (method: Parameters<typeof storefrontGateway.respond>[0], ids: string[]) =>
      storefrontGateway.respond(
        method as 'saveCollection',
        storefrontOk(
          collection({
            productIds: ids,
          }),
        ),
      )
    reply('addCollectionProduct', ['a'])
    await store.dispatch(addCollectionProduct({ id, productId: 'a' }))
    expect(data()?.productIds).toEqual(['a'])
    reply('reorderCollectionProducts', ['b', 'a'])
    await store.dispatch(reorderCollectionProducts({ id, productIds: ['b', 'a'] }))
    expect(data()?.productIds).toEqual(['b', 'a'])
    reply('removeCollectionProduct', [])
    await store.dispatch(removeCollectionProduct({ id, productId: 'a' }))
    expect(data()?.productIds).toEqual([])
    await store.dispatch(saveCollection({ id, input }))
    await store.dispatch(publishCollection({ id }))
    expect(data()?.status).toBe('published')
    await store.dispatch(unpublishCollection({ id }))
    expect(data()?.status).toBe('draft')
    await store.dispatch(deleteCollection({ id }))
    expect(data()).toBeNull()
    await store.dispatch(createCollection(input))
    expect(data()).not.toBeNull()
  })

  it('descarta por contexto e recarrega permissões no 403', async () => {
    const { store, storefrontGateway, identity, data } = setup()
    let release = () => {}
    storefrontGateway.respond(
      'getCollection',
      () => new Promise((resolve) => (release = () => resolve(storefrontOk(collection())))),
    )
    const pending = store.dispatch(loadCollection({ id }))
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    release()
    await pending
    expect(data()).toBeNull()
    await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha-de-teste' }))
    await vi.waitFor(() => expect(store.getState().identity.identity).not.toBeNull())
    const before = identity.calls.getIdentity.length
    storefrontGateway.respond('publishCollection', storefrontFail('forbidden'))
    await store.dispatch(publishCollection({ id }))
    expect(identity.calls.getIdentity.length).toBeGreaterThan(before)
  })
})
