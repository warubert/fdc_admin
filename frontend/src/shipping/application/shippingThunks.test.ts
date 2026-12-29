import { describe, expect, it, vi } from 'vitest'
import {
  buildIdentity,
  createFakeIdentityGateway,
  deferred,
  membership,
  ok,
} from '../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../identity/application/thunks'
import { tenantContextReset } from '../../identity/state/events'
import { makeStore, type AppDispatch } from '../../store/store'
import type { ShippingSettingsInput } from '../domain/shippingSettings'
import type { Result } from './ports'
import { loadShippingSettings, saveShippingSettings } from './shippingThunks'
import {
  createFakeShippingGateway,
  settings,
  shippingFail,
  type FakeShippingGateway,
} from './testing/fakeShippingGateway'

const identity = () =>
  buildIdentity({
    activeTenantId: 'tenant-a',
    memberships: [membership({ permissions: ['shipping.read', 'shipping.manage'] })],
  })

async function setup(shippingGateway: FakeShippingGateway = createFakeShippingGateway()) {
  const gateway = createFakeIdentityGateway({ getIdentity: ok(identity()) })
  const store = makeStore({ gateway, shippingGateway })
  await store.dispatch(login({ email: 'a@b.c', password: 'x' }))
  await new Promise((resolve) => setTimeout(resolve, 0))
  return { store, gateway, shippingGateway }
}

const INPUT: ShippingSettingsInput = { preparation_days: 1, regions: [] }

const cases = [
  ['loadShippingSettings', 'getSettings', () => loadShippingSettings()],
  ['saveShippingSettings', 'replaceSettings', () => saveShippingSettings(INPUT)],
] as const

const dispatchCase = (dispatch: AppDispatch, thunk: (typeof cases)[number][2]) =>
  dispatch(thunk() as ReturnType<typeof loadShippingSettings>)

describe('thunks do frete', () => {
  it('resolvem com o valor da porta', async () => {
    const { store, shippingGateway } = await setup()
    expect((await store.dispatch(loadShippingSettings())).payload).toEqual(settings())
    expect((await store.dispatch(saveShippingSettings(INPUT))).payload).toEqual(
      settings({ version: 2 }),
    )
    expect(shippingGateway.calls.replaceSettings).toEqual([INPUT])
    expect(shippingGateway.calls.getSettings[0]).toBeInstanceOf(AbortSignal)
  })

  it.each(cases)('%s rejeita com o erro da porta', async (_, name, thunk) => {
    const shippingGateway = createFakeShippingGateway()
    shippingGateway.respond(name, shippingFail('validation', 'shipping_regions_overlap'))
    const { store } = await setup(shippingGateway)
    const action = await dispatchCase(store.dispatch, thunk)
    expect(action.payload).toEqual({ kind: 'validation', reason: 'shipping_regions_overlap' })
    expect(action.meta).toMatchObject({ discarded: false })
  })

  it.each(cases)('%s descarta a resposta após a troca de loja', async (_, name, thunk) => {
    const pending = deferred<Result<never>>()
    const shippingGateway = createFakeShippingGateway()
    shippingGateway.respond(name, () => pending.promise)
    const { store } = await setup(shippingGateway)
    const running = dispatchCase(store.dispatch, thunk)
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    pending.resolve(shippingFail('unavailable'))
    expect((await running).meta).toMatchObject({ discarded: true })
  })

  it.each(cases)('%s recarrega as permissões em 403', async (_, name, thunk) => {
    const shippingGateway = createFakeShippingGateway()
    shippingGateway.respond(name, shippingFail('forbidden'))
    const { store, gateway } = await setup(shippingGateway)
    const before = gateway.calls.getIdentity.length
    await dispatchCase(store.dispatch, thunk)
    await vi.waitFor(() => expect(gateway.calls.getIdentity.length).toBeGreaterThan(before))
  })
})
