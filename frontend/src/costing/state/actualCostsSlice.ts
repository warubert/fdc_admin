import { createSlice, type Draft } from '@reduxjs/toolkit'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadActualCost, loadVariance } from '../application/actualCostThunks'
import type { ActualCost, Variance } from '../domain/actualCost'
import type { Loadable } from './loadable'

export interface OrderCostEntry {
  actualCost: Loadable<ActualCost>
  variance: Loadable<Variance>
}

/** Custo real e variação por ordem, da loja ativa, só em memória. */
export interface ActualCostsState {
  byOrder: Record<string, OrderCostEntry>
}

export const initialActualCostsState: ActualCostsState = { byOrder: {} }

const asDraft = <T>(value: T) => value as Draft<T>

const entryOf = (state: Draft<ActualCostsState>, orderId: string) =>
  (state.byOrder[orderId] ??= {
    actualCost: { status: 'idle' },
    variance: { status: 'idle' },
  })

export const actualCostsSlice = createSlice({
  name: 'actualCosts',
  initialState: initialActualCostsState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialActualCostsState)
      .addCase(sessionEnded, () => initialActualCostsState)
      .addCase(loadActualCost.pending, (state, action) => {
        const entry = entryOf(state, action.meta.arg.orderId).actualCost
        entry.status = 'loading'
        entry.requestId = action.meta.requestId
      })
      .addCase(loadActualCost.fulfilled, (state, action) => {
        const entry = entryOf(state, action.meta.arg.orderId)
        if (entry.actualCost.requestId !== action.meta.requestId) return
        entry.actualCost = {
          status: 'ready',
          requestId: action.meta.requestId,
          value: asDraft(action.payload),
        }
      })
      .addCase(loadActualCost.rejected, (state, action) => {
        // Descartada depois da troca de loja: não recria a entrada já zerada.
        if (action.meta.discarded) return
        const entry = entryOf(state, action.meta.arg.orderId).actualCost
        if (entry.requestId !== action.meta.requestId) return
        entry.status = 'failed'
        entry.error = action.payload ?? { kind: 'unexpected' }
        delete entry.value
      })
      .addCase(loadVariance.pending, (state, action) => {
        const entry = entryOf(state, action.meta.arg.orderId).variance
        entry.status = 'loading'
        entry.requestId = action.meta.requestId
      })
      .addCase(loadVariance.fulfilled, (state, action) => {
        const entry = entryOf(state, action.meta.arg.orderId)
        if (entry.variance.requestId !== action.meta.requestId) return
        entry.variance = {
          status: 'ready',
          requestId: action.meta.requestId,
          value: asDraft(action.payload),
        }
      })
      .addCase(loadVariance.rejected, (state, action) => {
        // Descartada depois da troca de loja: não recria a entrada já zerada.
        if (action.meta.discarded) return
        const entry = entryOf(state, action.meta.arg.orderId).variance
        if (entry.requestId !== action.meta.requestId) return
        entry.status = 'failed'
        entry.error = action.payload ?? { kind: 'unexpected' }
        delete entry.value
      })
  },
})
