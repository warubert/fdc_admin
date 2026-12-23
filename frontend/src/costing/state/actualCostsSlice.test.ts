import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadActualCost, loadVariance } from '../application/actualCostThunks'
import { actualCost, ORDER, OTHER_ORDER, variance } from '../application/testing/actualCostFixtures'
import { actualCostsSlice, initialActualCostsState } from './actualCostsSlice'

const reducer = actualCostsSlice.reducer
const pending = reducer(initialActualCostsState, loadActualCost.pending('r1', { orderId: ORDER }))

describe('slice actualCosts', () => {
  it('guarda custo e variação por ordem, independentes', () => {
    let state = reducer(pending, loadActualCost.fulfilled(actualCost(), 'r1', { orderId: ORDER }))
    state = reducer(state, loadVariance.pending('v1', { orderId: ORDER }))
    state = reducer(state, loadActualCost.pending('r2', { orderId: OTHER_ORDER }))
    expect(state.byOrder[ORDER].actualCost).toMatchObject({ status: 'ready' })
    expect(state.byOrder[ORDER].variance.status).toBe('loading')
    expect(state.byOrder[OTHER_ORDER].actualCost.status).toBe('loading')
    state = reducer(state, loadVariance.fulfilled(variance(), 'v1', { orderId: ORDER }))
    expect(state.byOrder[ORDER].variance.value).toEqual(variance())
  })

  it('ignora resposta de requestId obsoleto', () => {
    const state = reducer(pending, loadActualCost.pending('r2', { orderId: ORDER }))
    const late = reducer(state, loadActualCost.fulfilled(actualCost(), 'r1', { orderId: ORDER }))
    expect(late.byOrder[ORDER].actualCost.value).toBeUndefined()
    expect(late.byOrder[ORDER].actualCost.status).toBe('loading')
  })

  it('guarda not_started e ignora rejeição descartada', () => {
    const error = { kind: 'conflict', code: 'not_started' } as const
    const state = reducer(
      pending,
      loadActualCost.rejected(null, 'r1', { orderId: ORDER }, error, { discarded: false }),
    )
    expect(state.byOrder[ORDER].actualCost).toMatchObject({ status: 'failed', error })
    const discarded = reducer(
      pending,
      loadActualCost.rejected(
        null,
        'r1',
        { orderId: ORDER },
        { kind: 'unexpected' },
        {
          discarded: true,
        },
      ),
    )
    expect(discarded.byOrder[ORDER].actualCost.status).toBe('loading')
  })

  it.each([
    ['troca de loja', tenantContextReset({ reason: 'switch' })],
    ['fim da sessão', sessionEnded({ reason: 'revoked' })],
  ])('é zerado na %s', (_, event) => {
    expect(reducer(pending, event)).toEqual(initialActualCostsState)
  })
})
