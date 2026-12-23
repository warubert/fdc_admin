import { createSlice, isAnyOf, type Draft } from '@reduxjs/toolkit'
import { hasNextPage } from '../../catalog/domain/listPagination'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  cancelOverheadRate,
  createOverheadRate,
  loadEffectiveOverheadRate,
  loadOverheadRatePage,
} from '../application/overheadRateThunks'
import { type EffectiveOverheadRate, type OverheadRate } from '../domain/overheadRate'
import { COSTING_PAGE_SIZE } from '../domain/costingPagination'
import type { Loadable, LoadedPage } from './loadable'

/** data-model.md → slice `overheadRates`. Dados da loja ativa, só em memória. */
export interface OverheadRatesState {
  effective: Loadable<EffectiveOverheadRate>
  history: Loadable<LoadedPage<OverheadRate>>
}

export const initialOverheadRatesState: OverheadRatesState = {
  effective: { status: 'idle' },
  history: { status: 'idle' },
}

const asDraft = <T>(value: T) => value as Draft<T>

export const overheadRatesSlice = createSlice({
  name: 'overheadRates',
  initialState: initialOverheadRatesState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialOverheadRatesState)
      .addCase(sessionEnded, () => initialOverheadRatesState)
      .addCase(loadOverheadRatePage.pending, (state, action) => {
        state.history.status = 'loading'
        state.history.requestId = action.meta.requestId
      })
      .addCase(loadOverheadRatePage.fulfilled, (state, action) => {
        if (state.history.requestId !== action.meta.requestId) return
        state.history = {
          status: 'ready',
          requestId: action.meta.requestId,
          value: asDraft({
            page: action.meta.arg.page,
            items: action.payload,
            hasNext: hasNextPage(action.payload.length, action.meta.arg.page, COSTING_PAGE_SIZE),
          }),
        }
      })
      .addCase(loadOverheadRatePage.rejected, (state, action) => {
        if (state.history.requestId !== action.meta.requestId || action.meta.discarded) return
        state.history.status = 'failed'
        state.history.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(loadEffectiveOverheadRate.pending, (state, action) => {
        state.effective.status = 'loading'
        state.effective.requestId = action.meta.requestId
      })
      .addCase(loadEffectiveOverheadRate.fulfilled, (state, action) => {
        if (state.effective.requestId !== action.meta.requestId) return
        state.effective = {
          status: 'ready',
          requestId: action.meta.requestId,
          value: asDraft(action.payload),
        }
      })
      .addCase(loadEffectiveOverheadRate.rejected, (state, action) => {
        if (state.effective.requestId !== action.meta.requestId || action.meta.discarded) return
        state.effective.status = 'failed'
        state.effective.error = action.payload ?? { kind: 'unexpected' }
      })
      // Depois de incluir ou cancelar, histórico e vigente já não valem e são consultados de novo.
      .addMatcher(isAnyOf(createOverheadRate.fulfilled, cancelOverheadRate.fulfilled), (state) => {
        state.history.status = 'idle'
        state.effective.status = 'idle'
      })
  },
})
