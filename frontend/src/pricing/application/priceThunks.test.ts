import {
  combineSlices,
  configureStore,
  type Middleware,
  type UnknownAction,
} from '@reduxjs/toolkit'
import { describe, expect, it, vi } from 'vitest'
import { failResult, okResult } from '../../catalog/application/testing/fakeCategoryGateway'
import { createCredentialStore, createRequestScope } from '../../identity/application/credentials'
import {
  buildIdentity,
  createFakeIdentityGateway,
  deferred,
  membership,
  ok,
  twoTenantIdentity,
} from '../../identity/application/testing/fakeIdentityGateway'
import { handleForbidden, login, selectTenant } from '../../identity/application/thunks'
import { identitySlice } from '../../identity/state/identitySlice'
import { sessionSlice } from '../../identity/state/sessionSlice'
import type { Result } from './ports'
import { loadVariantPrice, setVariantPrice } from './priceThunks'
import { createFakePriceGateway, variantPrice } from './testing/fakePriceGateway'

const writer = membership({ permissions: ['catalog.products.read', 'catalog.products.write'] })

async function setup(priceGateway = createFakePriceGateway()) {
  const gateway = createFakeIdentityGateway({
    getIdentity: ok(buildIdentity({ activeTenantId: 'tenant-a', memberships: [writer] })),
  })
  const requestScope = createRequestScope()
  const extra = {
    gateway,
    credentials: createCredentialStore(),
    requestScope,
    clock: { now: () => 0 },
    priceGateway,
  }
  const actions: UnknownAction[] = []
  const recorder: Middleware = () => (next) => (action) => {
    actions.push(action as UnknownAction)
    return next(action)
  }
  const store = configureStore({
    reducer: combineSlices(sessionSlice, identitySlice),
    middleware: (getDefault) => getDefault({ thunk: { extraArgument: extra } }).concat(recorder),
  })
  await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
  await vi.waitFor(() => expect(store.getState().identity.status).toBe('ready'))
  return { store, gateway, priceGateway, requestScope, actions }
}

describe('loadVariantPrice', () => {
  it('devolve o preço e usa o sinal do escopo', async () => {
    const price = variantPrice({ variantId: 'v1' })
    const { store, priceGateway, requestScope } = await setup(
      createFakePriceGateway({ get: okResult(price) }),
    )
    const result = await store.dispatch(loadVariantPrice({ variantId: 'v1' }))
    expect(result.payload).toEqual(price)
    expect(priceGateway.calls.get).toEqual([{ variantId: 'v1', signal: requestScope.signal() }])
  })

  it('not_found vira "sem preço" (null), sem rejeitar', async () => {
    const { store } = await setup(createFakePriceGateway({ get: failResult('not_found') }))
    const result = await store.dispatch(loadVariantPrice({ variantId: 'v1' }))
    expect(result.meta).toMatchObject({ requestStatus: 'fulfilled' })
    expect(result.payload).toBeNull()
  })

  it.each(['network', 'unexpected', 'unavailable', 'unauthorized'] as const)(
    '%s rejeita com o erro',
    async (kind) => {
      const { store } = await setup(createFakePriceGateway({ get: failResult(kind) }))
      const result = await store.dispatch(loadVariantPrice({ variantId: 'v1' }))
      expect(result.payload).toEqual({ kind })
      expect(result.meta).toMatchObject({ requestStatus: 'rejected', discarded: false })
    },
  )

  it('descarta o resultado quando a loja muda durante a chamada', async () => {
    const pending = deferred<Result<ReturnType<typeof variantPrice>>>()
    const { store, gateway } = await setup(createFakePriceGateway({ get: () => pending.promise }))
    gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
    gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    await store.dispatch(handleForbidden())
    const running = store.dispatch(loadVariantPrice({ variantId: 'v1' }))
    await store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(okResult(variantPrice()))
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })

  it('403 recarrega as permissões antes de rejeitar', async () => {
    const { store, gateway, actions } = await setup(
      createFakePriceGateway({ get: failResult('forbidden') }),
    )
    const loadsBefore = gateway.calls.getIdentity.length
    const result = await store.dispatch(loadVariantPrice({ variantId: 'v1' }))
    expect(result.payload).toEqual({ kind: 'forbidden' })
    expect(gateway.calls.getIdentity.length).toBe(loadsBefore + 1)
    const types = actions.map((action) => action.type)
    expect(types.indexOf('identity/handleForbidden/pending')).toBeLessThan(
      types.indexOf(result.type),
    )
  })
})

describe('setVariantPrice', () => {
  it('envia o valor normalizado uma única vez', async () => {
    const { store, priceGateway } = await setup()
    const result = await store.dispatch(setVariantPrice({ variantId: 'v1', amount: '129.90' }))
    expect(result.meta).toMatchObject({ requestStatus: 'fulfilled' })
    expect(priceGateway.calls.set).toEqual([{ variantId: 'v1', amount: '129.90' }])
  })

  it.each(['network', 'unexpected', 'unauthorized', 'validation', 'not_found'] as const)(
    '%s rejeita com o erro e não repete o envio',
    async (kind) => {
      const priceGateway = createFakePriceGateway({ set: failResult(kind) })
      const { store } = await setup(priceGateway)
      const result = await store.dispatch(setVariantPrice({ variantId: 'v1', amount: '10' }))
      expect(result.payload).toEqual({ kind })
      expect(result.meta).toMatchObject({ requestStatus: 'rejected', discarded: false })
      expect(priceGateway.calls.set).toHaveLength(1)
    },
  )

  it('descarta o resultado quando a loja muda durante o envio', async () => {
    const pending = deferred<Result<void>>()
    const { store, gateway } = await setup(createFakePriceGateway({ set: () => pending.promise }))
    gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
    gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    await store.dispatch(handleForbidden())
    const running = store.dispatch(setVariantPrice({ variantId: 'v1', amount: '10' }))
    await store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(okResult(undefined))
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })

  it('403 recarrega as permissões antes de rejeitar', async () => {
    const { store, gateway } = await setup(createFakePriceGateway({ set: failResult('forbidden') }))
    const loadsBefore = gateway.calls.getIdentity.length
    const result = await store.dispatch(setVariantPrice({ variantId: 'v1', amount: '10' }))
    expect(result.payload).toEqual({ kind: 'forbidden' })
    expect(gateway.calls.getIdentity.length).toBe(loadsBefore + 1)
  })
})
