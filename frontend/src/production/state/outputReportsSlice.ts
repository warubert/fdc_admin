import { createSlice, type Draft } from '@reduxjs/toolkit'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { reportQueryKey } from '../../shared/domain/reportPagination'
import {
  failReport,
  finishReport,
  startReport,
  type ReportEntry,
} from '../../shared/state/reportEntry'
import { loadOutputReport } from '../application/outputReportThunks'
import type { OutputReportRow } from '../domain/outputReport'
import type { ProductionError } from '../domain/productionError'

export interface OutputReportsState {
  output: ReportEntry<OutputReportRow, ProductionError>
}

export const initialOutputReportsState: OutputReportsState = { output: { status: 'idle' } }

export const outputReportsSlice = createSlice({
  name: 'outputReports',
  initialState: initialOutputReportsState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialOutputReportsState)
      .addCase(sessionEnded, () => initialOutputReportsState)
      .addCase(loadOutputReport.pending, (state, { meta }) => {
        startReport(state.output, meta.requestId, reportQueryKey(meta.arg))
      })
      .addCase(loadOutputReport.fulfilled, (state, { meta, payload }) => {
        finishReport(
          state.output,
          meta.requestId,
          reportQueryKey(meta.arg),
          payload as Draft<typeof payload>,
        )
      })
      .addCase(loadOutputReport.rejected, (state, { meta, payload }) => {
        if (meta.discarded) return
        const error = payload ?? { kind: 'unexpected' as const }
        failReport(state.output, meta.requestId, reportQueryKey(meta.arg), error)
      })
  },
})
