import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  initialVariantCostsState,
  variantCostsSlice,
  type VariantCostsState,
} from './variantCostsSlice'

const reducer = variantCostsSlice.reducer

const populated: VariantCostsState = {
  costs: { v1: { status: 'loading', requestId: 'r1' } },
  standardHistory: { v1: { status: 'failed', error: { kind: 'network' } } },
  standardCosts: { s1: { status: 'idle' } },
  productSummaries: { p1: { status: 'loading', requestId: 'r2' } },
}

describe('variantCostsSlice', () => {
  it('estado inicial vazio', () => {
    const state = reducer(undefined, { type: '@@init' })
    expect(state).toEqual(initialVariantCostsState)
    expect(state).toEqual({
      costs: {},
      standardHistory: {},
      standardCosts: {},
      productSummaries: {},
    })
  })

  it('volta ao inicial na troca de loja', () => {
    expect(reducer(populated, tenantContextReset({ reason: 'switch' }))).toEqual(
      initialVariantCostsState,
    )
  })

  it('volta ao inicial no fim da sessão', () => {
    expect(reducer(populated, sessionEnded({ reason: 'revoked' }))).toEqual(
      initialVariantCostsState,
    )
  })
})
