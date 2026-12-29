import { describe, expect, it } from 'vitest'
import {
  buildIdentity,
  createFakeIdentityGateway,
  membership,
  ok,
} from '../../identity/application/testing/fakeIdentityGateway'
import { loadIdentity } from '../../identity/application/thunks'
import { makeStore } from '../../store/store'
import { loadPublication } from '../application/publicationThunks'
import {
  createFakeStorefrontGateway,
  PRODUCT_ID,
  publication,
} from '../application/testing/fakeStorefrontGateway'
import {
  selectCanManageStorefront,
  selectCanReadStorefront,
  selectProductPublication,
  selectPublishedProducts,
} from './storefrontSelectors'

async function storeWith(permissions: string[]) {
  const identity = buildIdentity({
    activeTenantId: 'tenant-a',
    memberships: [membership({ permissions })],
  })
  const gateway = createFakeIdentityGateway({ getIdentity: ok(identity) })
  const store = makeStore({ gateway, storefrontGateway: createFakeStorefrontGateway() })
  await store.dispatch(loadIdentity())
  return store
}

describe('selectors da vitrine', () => {
  it.each([
    [[], false, false],
    [['storefront.content.read'], true, false],
    [['storefront.content.read', 'storefront.content.manage'], true, true],
  ])('permissões %j', async (permissions, read, manage) => {
    const state = (await storeWith(permissions)).getState()
    expect(selectCanReadStorefront(state)).toBe(read)
    expect(selectCanManageStorefront(state)).toBe(manage)
  })

  it('o estado de publicação é só do produto pedido', async () => {
    const store = await storeWith(['storefront.content.read'])
    await store.dispatch(loadPublication({ productId: PRODUCT_ID }))
    const state = store.getState()
    expect(selectProductPublication(state, PRODUCT_ID)?.data).toEqual(publication())
    expect(selectProductPublication(state, 'outro')).toBeNull()
    expect(selectPublishedProducts(state)).toMatchObject({ status: 'idle', items: [] })
  })
})
