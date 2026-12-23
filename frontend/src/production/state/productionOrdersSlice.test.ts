import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadOrder } from '../application/orderThunks'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import { selectTenant } from '../../identity/application/thunks'
import {
  createFakeProductionGateway,
  failResult,
  okResult,
} from '../application/testing/fakeProductionGateway'
import { ORDER_ID, order } from '../application/testing/productionFixtures'
import { setupProductionStore } from '../application/testing/productionStore'
import {
  initialProductionOrdersState,
  productionOrdersSlice,
  type ProductionOrdersState,
} from './productionOrdersSlice'

const reducer = productionOrdersSlice.reducer

describe('slice productionOrders', () => {
  it('estado inicial vazio', () => {
    expect(initialProductionOrdersState).toEqual({
      general: { status: 'idle' },
      byVariant: {},
      orders: {},
      availability: {},
      usage: {},
      writing: {},
    })
    expect(reducer(undefined, { type: 'qualquer' })).toEqual(initialProductionOrdersState)
  })

  const dirty: ProductionOrdersState = {
    general: { status: 'failed', error: { kind: 'network' } },
    byVariant: { v1: { status: 'loading', requestId: 'r1' } },
    orders: { [ORDER_ID]: { status: 'ready', value: order() } },
    availability: {},
    usage: {},
    writing: { [ORDER_ID]: true },
  }

  it.each([
    ['troca de loja', tenantContextReset({ reason: 'switch' })],
    ['fim da sessão', sessionEnded({ reason: 'logout' })],
  ])('%s volta ao estado inicial', (_, action) => {
    expect(reducer(dirty, action)).toEqual(initialProductionOrdersState)
  })

  it('marca writing no pending e o limpa ao concluir (prefixo de transição)', () => {
    const arg = { id: ORDER_ID }
    const pending = { type: 'production/orders/write/plan/pending', meta: { arg, requestId: 'x' } }
    const writing = reducer(initialProductionOrdersState, pending)
    expect(writing.writing).toEqual({ [ORDER_ID]: true })
    const done = reducer(writing, { ...pending, type: 'production/orders/write/plan/fulfilled' })
    expect(done.writing).toEqual({})
    const rejected = reducer(writing, { ...pending, type: 'production/orders/write/plan/rejected' })
    expect(rejected.writing).toEqual({})
  })

  it('carrega a ordem e ignora a resposta de uma requisição obsoleta', async () => {
    const first = deferred<ReturnType<typeof okResult>>()
    const gateway = createFakeProductionGateway({
      getOrder: () => first.promise as never,
    })
    const { store } = await setupProductionStore({ productionGateway: gateway })
    const stale = store.dispatch(loadOrder({ id: ORDER_ID }))
    expect(store.getState().productionOrders.orders[ORDER_ID]?.status).toBe('loading')
    gateway.respond('getOrder', okResult(order({ number: 99 })))
    await store.dispatch(loadOrder({ id: ORDER_ID }))
    expect(store.getState().productionOrders.orders[ORDER_ID]?.value?.number).toBe(99)
    first.resolve(okResult(order({ number: 1 })))
    await stale
    expect(store.getState().productionOrders.orders[ORDER_ID]?.value?.number).toBe(99)
  })

  it('falha guarda o erro e mantém o valor anterior', async () => {
    const { store, productionGateway } = await setupProductionStore()
    await store.dispatch(loadOrder({ id: ORDER_ID }))
    productionGateway.respond('getOrder', failResult('network'))
    await store.dispatch(loadOrder({ id: ORDER_ID }))
    expect(store.getState().productionOrders.orders[ORDER_ID]).toMatchObject({
      status: 'failed',
      error: { kind: 'network' },
      value: order(),
    })
  })

  it('resposta que chega depois da troca de loja é descartada', async () => {
    const slow = deferred<ReturnType<typeof okResult>>()
    const gateway = createFakeProductionGateway({ getOrder: () => slow.promise as never })
    const { store } = await setupProductionStore({ productionGateway: gateway, twoStores: true })
    const pending = store.dispatch(loadOrder({ id: ORDER_ID }))
    await store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    slow.resolve(okResult(order()))
    await pending
    expect(store.getState().productionOrders).toEqual(initialProductionOrdersState)
  })
})
