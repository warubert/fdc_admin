import { describe, expect, it } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import { tenantContextReset } from '../../identity/state/events'
import { loadActualCost, loadVariance } from './actualCostThunks'
import type { Result } from './ports'
import { actualCost, ORDER, variance } from './testing/actualCostFixtures'
import { setupCostingStore } from './testing/costingStore'
import { createFakeActualCostGateway, failResult, okResult } from './testing/fakeActualCostGateway'
import type { ActualCost } from '../domain/actualCost'

describe('thunks do custo real', () => {
  it('consulta com o signal do escopo e grava no slice', async () => {
    const actualCostGateway = createFakeActualCostGateway({
      getActualCost: okResult(actualCost()),
      getVariance: okResult(variance()),
    })
    const { store } = await setupCostingStore({ actualCostGateway })
    await store.dispatch(loadActualCost({ orderId: ORDER }))
    await store.dispatch(loadVariance({ orderId: ORDER }))
    expect(actualCostGateway.calls.getActualCost[0]).toEqual([ORDER, expect.any(AbortSignal)])
    expect(actualCostGateway.calls.getVariance[0]).toEqual([ORDER, expect.any(AbortSignal)])
    expect(store.getState().actualCosts.byOrder[ORDER].actualCost.value).toEqual(actualCost())
    expect(store.getState().actualCosts.byOrder[ORDER].variance.value).toEqual(variance())
  })

  it('descarta a resposta depois da troca de loja', async () => {
    const slow = deferred<Result<ActualCost>>()
    const actualCostGateway = createFakeActualCostGateway({ getActualCost: () => slow.promise })
    const { store } = await setupCostingStore({ actualCostGateway })
    const running = store.dispatch(loadActualCost({ orderId: ORDER }))
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    slow.resolve(okResult(actualCost()))
    await running
    expect(store.getState().actualCosts.byOrder).toEqual({})
  })

  it('não repete depois de falhar', async () => {
    const actualCostGateway = createFakeActualCostGateway({
      getActualCost: failResult('unavailable'),
    })
    const { store } = await setupCostingStore({ actualCostGateway })
    await store.dispatch(loadActualCost({ orderId: ORDER }))
    expect(actualCostGateway.calls.getActualCost).toHaveLength(1)
    expect(store.getState().actualCosts.byOrder[ORDER].actualCost.error).toEqual({
      kind: 'unavailable',
    })
  })
})
