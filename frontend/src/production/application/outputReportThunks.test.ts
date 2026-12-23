import { describe, expect, it } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import { tenantContextReset } from '../../identity/state/events'
import { reportQueryKey, type ReportPage } from '../../shared/domain/reportPagination'
import type { OutputReportRow } from '../domain/outputReport'
import { loadOutputReport } from './outputReportThunks'
import type { Result } from './ports'
import { createFakeOutputReportGateway } from './testing/fakeOutputReportGateway'
import { setupProductionStore } from './testing/productionStore'

const QUERY = { from: '2026-12-01', to: '2026-12-31', variantId: null, page: 1 }
const page = { items: [], limit: 50, offset: 0, total: 0 }

describe('thunk do relatório de produção', () => {
  it('consulta com o signal e guarda a chave', async () => {
    const outputReportGateway = createFakeOutputReportGateway({
      listOutputReport: { ok: true, value: page },
    })
    const { store } = await setupProductionStore({ outputReportGateway })
    await store.dispatch(loadOutputReport(QUERY))
    expect(outputReportGateway.calls.listOutputReport[0]).toEqual([QUERY, expect.any(AbortSignal)])
    expect(store.getState().outputReports.output.queryKey).toBe(reportQueryKey(QUERY))
  })

  it('descarta a resposta depois da troca de loja e não repete', async () => {
    const slow = deferred<Result<ReportPage<OutputReportRow>>>()
    const outputReportGateway = createFakeOutputReportGateway({
      listOutputReport: () => slow.promise,
    })
    const { store } = await setupProductionStore({ outputReportGateway })
    const running = store.dispatch(loadOutputReport(QUERY))
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    slow.resolve({ ok: true, value: page })
    await running
    expect(store.getState().outputReports.output.value).toBeUndefined()
    expect(outputReportGateway.calls.listOutputReport).toHaveLength(1)
  })
})
