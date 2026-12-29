import { describe, expect, it } from 'vitest'
import {
  buildIdentity,
  createFakeIdentityGateway,
  membership,
  ok,
} from '../../identity/application/testing/fakeIdentityGateway'
import { loadIdentity } from '../../identity/application/thunks'
import { makeStore } from '../../store/store'
import {
  selectCanManageShipping,
  selectCanReadShipping,
  selectShippingSettings,
} from './shippingSelectors'

describe('selectors do frete', () => {
  it.each([
    [[], false, false],
    [['shipping.read'], true, false],
    [['shipping.read', 'shipping.manage'], true, true],
  ])('permissões %j', async (permissions, read, manage) => {
    const identity = buildIdentity({
      activeTenantId: 'tenant-a',
      memberships: [membership({ permissions })],
    })
    const store = makeStore({
      gateway: createFakeIdentityGateway({ getIdentity: ok(identity) }),
    })
    await store.dispatch(loadIdentity())
    const state = store.getState()
    expect(selectCanReadShipping(state)).toBe(read)
    expect(selectCanManageShipping(state)).toBe(manage)
    expect(selectShippingSettings(state)).toMatchObject({ status: 'idle', data: null })
  })
})
