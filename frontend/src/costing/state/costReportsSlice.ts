import { createSlice, type Draft } from '@reduxjs/toolkit'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { reportQueryKey } from '../../shared/domain/reportPagination'
import {
  failReport,
  finishReport,
  startReport,
  type ReportEntry,
} from '../../shared/state/reportEntry'
import { loadOrderCostReport, loadVariantCostReport } from '../application/costReportThunks'
import type { CostingError } from '../domain/costingError'
import type { OrderCostReportRow, VariantCostReportRow } from '../domain/costReports'

export interface CostReportsState {
  orders: ReportEntry<OrderCostReportRow, CostingError>
  variants: ReportEntry<VariantCostReportRow, CostingError>
}

export const initialCostReportsState: CostReportsState = {
  orders: { status: 'idle' },
  variants: { status: 'idle' },
}

export const costReportsSlice = createSlice({
  name: 'costReports',
  initialState: initialCostReportsState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialCostReportsState)
      .addCase(sessionEnded, () => initialCostReportsState)
      .addCase(loadOrderCostReport.pending, (state, { meta }) => {
        startReport(state.orders, meta.requestId, reportQueryKey(meta.arg))
      })
      .addCase(loadOrderCostReport.fulfilled, (state, { meta, payload }) => {
        finishReport(
          state.orders,
          meta.requestId,
          reportQueryKey(meta.arg),
          payload as Draft<typeof payload>,
        )
      })
      .addCase(loadOrderCostReport.rejected, (state, { meta, payload }) => {
        if (meta.discarded) return
        const error = payload ?? { kind: 'unexpected' as const }
        failReport(state.orders, meta.requestId, reportQueryKey(meta.arg), error)
      })
      .addCase(loadVariantCostReport.pending, (state, { meta }) => {
        startReport(state.variants, meta.requestId, reportQueryKey(meta.arg))
      })
      .addCase(loadVariantCostReport.fulfilled, (state, { meta, payload }) => {
        finishReport(
          state.variants,
          meta.requestId,
          reportQueryKey(meta.arg),
          payload as Draft<typeof payload>,
        )
      })
      .addCase(loadVariantCostReport.rejected, (state, { meta, payload }) => {
        if (meta.discarded) return
        const error = payload ?? { kind: 'unexpected' as const }
        failReport(state.variants, meta.requestId, reportQueryKey(meta.arg), error)
      })
  },
})
