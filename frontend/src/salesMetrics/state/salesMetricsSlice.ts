import { createSlice, type Draft } from '@reduxjs/toolkit'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadSalesMetrics } from '../application/salesMetricsThunks'
import { metricsKey } from '../domain/metricsQuery'
import type { SalesMetrics } from '../domain/salesMetrics'

/** data-model.md → "Estado". Última consulta bem-sucedida da loja ativa, só em memória. */
export interface SalesMetricsState {
  key: string | null
  data: SalesMetrics | null
  /** Consulta mais recente: uma resposta atrasada de outra não a substitui. */
  requestId: string | null
}

export const initialSalesMetricsState: SalesMetricsState = {
  key: null,
  data: null,
  requestId: null,
}

export const salesMetricsSlice = createSlice({
  name: 'salesMetrics',
  initialState: initialSalesMetricsState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialSalesMetricsState)
      .addCase(sessionEnded, () => initialSalesMetricsState)
      .addCase(loadSalesMetrics.pending, (state, action) => {
        state.requestId = action.meta.requestId
      })
      .addCase(loadSalesMetrics.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.key = metricsKey(action.meta.arg)
        state.data = action.payload as Draft<SalesMetrics>
      })
  },
})
