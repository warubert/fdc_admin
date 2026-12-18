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
import type { MovementRequest } from '../domain/stock'
import type { Result } from './ports'
import {
  issueIdempotencyKey,
  loadStockMovements,
  loadVariantStock,
  recordStockMovement,
} from './stockThunks'
import { createFakeStockGateway, stockMovement } from './testing/fakeStockGateway'

const reader = membership({ permissions: ['inventory.stock.read', 'inventory.stock.adjust'] })
const request: MovementRequest = {
  type: 'inbound',
  quantity: 10,
  reason: 'opening_stock',
  note: null,
  unitCost: null,
}

async function setup(stockGateway = createFakeStockGateway()) {
  const gateway = createFakeIdentityGateway({
    getIdentity: ok(buildIdentity({ activeTenantId: 'tenant-a', memberships: [reader] })),
  })
  const requestScope = createRequestScope()
  const extra = {
    gateway,
    credentials: createCredentialStore(),
    requestScope,
    clock: { now: () => 0 },
    stockGateway,
    newIdempotencyKey: () => 'chave-nova',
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
  return { store, gateway, stockGateway, requestScope, actions }
}

async function switchTenantDuring<T>(
  setupResult: Awaited<ReturnType<typeof setup>>,
  start: () => Promise<T>,
) {
  const { store, gateway } = setupResult
  gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
  gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
  await store.dispatch(handleForbidden())
  const running = start()
  await store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
  return running
}

describe('issueIdempotencyKey', () => {
  it('devolve a chave do gerador injetado, de forma síncrona', async () => {
    const { store } = await setup()
    expect(store.dispatch(issueIdempotencyKey())).toBe('chave-nova')
  })
})

describe('loadVariantStock', () => {
  it('devolve o saldo e usa o sinal do escopo', async () => {
    const stockGateway = createFakeStockGateway({
      getBalance: okResult({ variantId: 'v1', quantity: 12 }),
    })
    const { store, requestScope } = await setup(stockGateway)
    const result = await store.dispatch(loadVariantStock({ variantId: 'v1' }))
    expect(result.payload).toEqual({ variantId: 'v1', quantity: 12 })
    expect(stockGateway.calls.getBalance).toEqual([
      { variantId: 'v1', signal: requestScope.signal() },
    ])
  })

  it.each(['not_found', 'network', 'unexpected', 'unavailable', 'unauthorized'] as const)(
    '%s rejeita com o erro',
    async (kind) => {
      const { store } = await setup(createFakeStockGateway({ getBalance: failResult(kind) }))
      const result = await store.dispatch(loadVariantStock({ variantId: 'v1' }))
      expect(result.payload).toEqual({ kind })
      expect(result.meta).toMatchObject({ requestStatus: 'rejected', discarded: false })
    },
  )

  it('descarta o resultado quando a loja muda durante a chamada', async () => {
    const pending = deferred<Result<{ variantId: string; quantity: number }>>()
    const context = await setup(createFakeStockGateway({ getBalance: () => pending.promise }))
    const running = switchTenantDuring(context, async () =>
      context.store.dispatch(loadVariantStock({ variantId: 'v1' })),
    )
    pending.resolve(okResult({ variantId: 'v1', quantity: 1 }))
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })

  it('403 recarrega as permissões antes de rejeitar', async () => {
    const { store, gateway } = await setup(
      createFakeStockGateway({ getBalance: failResult('forbidden') }),
    )
    const loadsBefore = gateway.calls.getIdentity.length
    const result = await store.dispatch(loadVariantStock({ variantId: 'v1' }))
    expect(result.payload).toEqual({ kind: 'forbidden' })
    expect(gateway.calls.getIdentity.length).toBe(loadsBefore + 1)
  })
})

describe('loadStockMovements', () => {
  it('pede a página com deslocamento e limite de 25', async () => {
    const items = [stockMovement()]
    const stockGateway = createFakeStockGateway({ listMovements: okResult(items) })
    const { store, requestScope } = await setup(stockGateway)
    const result = await store.dispatch(loadStockMovements({ variantId: 'v1', page: 3 }))
    expect(result.payload).toEqual(items)
    expect(stockGateway.calls.listMovements).toEqual([
      { variantId: 'v1', page: { limit: 25, offset: 50 }, signal: requestScope.signal() },
    ])
  })

  it.each(['network', 'unexpected', 'validation', 'not_found'] as const)(
    '%s rejeita com o erro',
    async (kind) => {
      const { store } = await setup(createFakeStockGateway({ listMovements: failResult(kind) }))
      const result = await store.dispatch(loadStockMovements({ variantId: 'v1', page: 1 }))
      expect(result.payload).toEqual({ kind })
    },
  )

  it('descarta o resultado quando a loja muda durante a chamada', async () => {
    const pending = deferred<Result<ReturnType<typeof stockMovement>[]>>()
    const context = await setup(createFakeStockGateway({ listMovements: () => pending.promise }))
    const running = switchTenantDuring(context, async () =>
      context.store.dispatch(loadStockMovements({ variantId: 'v1', page: 1 })),
    )
    pending.resolve(okResult([]))
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })
})

describe('recordStockMovement', () => {
  it('envia o pedido com a chave uma única vez e devolve o movimento', async () => {
    const movement = stockMovement({ balanceAfter: 10 })
    const stockGateway = createFakeStockGateway({ record: okResult(movement) })
    const { store } = await setup(stockGateway)
    const result = await store.dispatch(
      recordStockMovement({ variantId: 'v1', request, idempotencyKey: 'k1' }),
    )
    expect(result.payload).toEqual(movement)
    expect(stockGateway.calls.record).toEqual([{ variantId: 'v1', request, idempotencyKey: 'k1' }])
  })

  it.each([
    'network',
    'unexpected',
    'unauthorized',
    'conflict',
    'validation',
    'not_found',
  ] as const)('%s rejeita com o erro e não repete o envio', async (kind) => {
    const stockGateway = createFakeStockGateway({ record: failResult(kind) })
    const { store } = await setup(stockGateway)
    const result = await store.dispatch(
      recordStockMovement({ variantId: 'v1', request, idempotencyKey: 'k1' }),
    )
    expect(result.payload).toEqual({ kind })
    expect(result.meta).toMatchObject({ requestStatus: 'rejected', discarded: false })
    expect(stockGateway.calls.record).toHaveLength(1)
  })

  it('descarta o resultado quando a loja muda durante o envio', async () => {
    const pending = deferred<Result<ReturnType<typeof stockMovement>>>()
    const context = await setup(createFakeStockGateway({ record: () => pending.promise }))
    const running = switchTenantDuring(context, async () =>
      context.store.dispatch(
        recordStockMovement({ variantId: 'v1', request, idempotencyKey: 'k1' }),
      ),
    )
    pending.resolve(okResult(stockMovement()))
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })

  it('403 recarrega as permissões antes de rejeitar', async () => {
    const { store, gateway } = await setup(
      createFakeStockGateway({ record: failResult('forbidden') }),
    )
    const loadsBefore = gateway.calls.getIdentity.length
    const result = await store.dispatch(
      recordStockMovement({ variantId: 'v1', request, idempotencyKey: 'k1' }),
    )
    expect(result.payload).toEqual({ kind: 'forbidden' })
    expect(gateway.calls.getIdentity.length).toBe(loadsBefore + 1)
  })
})
