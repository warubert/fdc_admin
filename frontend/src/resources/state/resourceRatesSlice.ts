import { createSlice, type Draft } from '@reduxjs/toolkit'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadEffectiveRate, loadRateHistory, type RateHistory } from '../application/rateThunks'
import type { EffectiveRate, Rate, RateOwner } from '../domain/rate'
import type { ResourceError } from '../domain/resourceError'
import type { LoadState } from './workCentersSlice'

/** data-model.md → slice `resourceRates`: histórico e taxa vigente do dono aberto. */
export interface ResourceRatesState {
  owner: RateOwner | null
  history: {
    rates: Rate[]
    truncated: boolean
    load: LoadState
    error: ResourceError | null
    requestId: string | null
  }
  effective: {
    value: EffectiveRate | null
    load: LoadState
    error: ResourceError | null
    requestId: string | null
  }
}

const initialHistory: ResourceRatesState['history'] = {
  rates: [],
  truncated: false,
  load: 'idle',
  error: null,
  requestId: null,
}
const initialEffective: ResourceRatesState['effective'] = {
  value: null,
  load: 'idle',
  error: null,
  requestId: null,
}

export const initialResourceRatesState: ResourceRatesState = {
  owner: null,
  history: initialHistory,
  effective: initialEffective,
}

const asDraft = <T>(value: T) => value as Draft<T>

/** Abrir outro dono limpa o histórico e a taxa vigente do anterior. */
function adopt(state: Draft<ResourceRatesState>, owner: RateOwner) {
  if (state.owner?.kind === owner.kind && state.owner.id === owner.id) return
  state.owner = asDraft(owner)
  state.history = { ...initialHistory, rates: [] }
  state.effective = { ...initialEffective }
}

export const resourceRatesSlice = createSlice({
  name: 'resourceRates',
  initialState: initialResourceRatesState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialResourceRatesState)
      .addCase(sessionEnded, () => initialResourceRatesState)
      .addCase(loadRateHistory.pending, (state, action) => {
        adopt(state, action.meta.arg)
        state.history.load = 'loading'
        state.history.requestId = action.meta.requestId
      })
      .addCase(loadRateHistory.fulfilled, (state, action) => {
        if (state.history.requestId !== action.meta.requestId) return
        const payload: RateHistory = action.payload
        state.history.load = 'ready'
        state.history.rates = asDraft(payload.rates)
        state.history.truncated = payload.truncated
        state.history.error = null
      })
      .addCase(loadRateHistory.rejected, (state, action) => {
        if (state.history.requestId !== action.meta.requestId || action.meta.discarded) return
        state.history.load = 'failed'
        state.history.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(loadEffectiveRate.pending, (state, action) => {
        adopt(state, action.meta.arg.owner)
        state.effective.load = 'loading'
        state.effective.requestId = action.meta.requestId
      })
      .addCase(loadEffectiveRate.fulfilled, (state, action) => {
        if (state.effective.requestId !== action.meta.requestId) return
        state.effective.load = 'ready'
        state.effective.value = asDraft(action.payload)
        state.effective.error = null
      })
      .addCase(loadEffectiveRate.rejected, (state, action) => {
        if (state.effective.requestId !== action.meta.requestId || action.meta.discarded) return
        state.effective.load = 'failed'
        state.effective.error = action.payload ?? { kind: 'unexpected' }
      })
  },
})
