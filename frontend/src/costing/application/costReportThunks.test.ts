import { describe, expect, it } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import { tenantContextReset } from '../../identity/state/events'
import { reportQueryKey, type ReportPage } from '../../shared/domain/reportPagination'
import type { OrderCostReportRow } from '../domain/costReports'
import { loadOrderCostReport, loadVariantCostReport } from './costReportThunks'
import type { Result } from './ports'
import { orderReportRow, reportPage, variantReportRow, VARIANT } from './testing/actualCostFixtures'
import { setupCostingStore } from './testing/costingStore'
import { createFakeActualCostGateway, failResult, okResult } from './testing/fakeActualCostGateway'

const QUERY = { from: '2026-12-01', to: '2026-12-31', variantId: VARIANT, page: 1 }

describe('thunks dos relatórios de custo', () => {
  it('consulta com o signal e guarda a chave da consulta', async () => {
    const actualCostGateway = createFakeActualCostGateway({
      listOrderCostReport: okResult(reportPage([orderReportRow()])),
      listVariantCostReport: okResult(reportPage([variantReportRow()])),
    })
    const { store } = await setupCostingStore({ actualCostGateway })
    await store.dispatch(loadOrderCostReport(QUERY))
    await store.dispatch(loadVariantCostReport(QUERY))
    expect(actualCostGateway.calls.listOrderCostReport[0]).toEqual([QUERY, expect.any(AbortSignal)])
    expect(actualCostGateway.calls.listVariantCostReport[0]).toEqual([
      QUERY,
      expect.any(AbortSignal),
    ])
    expect(store.getState().costReports.orders.queryKey).toBe(reportQueryKey(QUERY))
    expect(store.getState().costReports.variants.value?.items).toEqual([variantReportRow()])
  })

  it('descarta a resposta depois da troca de loja e não repete falhas', async () => {
    const slow = deferred<Result<ReportPage<OrderCostReportRow>>>()
    const actualCostGateway = createFakeActualCostGateway({
      listOrderCostReport: () => slow.promise,
      listVariantCostReport: failResult('network'),
    })
    const { store } = await setupCostingStore({ actualCostGateway })
    const running = store.dispatch(loadOrderCostReport(QUERY))
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    slow.resolve(okResult(reportPage([orderReportRow()])))
    await running
    expect(store.getState().costReports.orders.value).toBeUndefined()
    await store.dispatch(loadVariantCostReport(QUERY))
    expect(actualCostGateway.calls.listVariantCostReport).toHaveLength(1)
  })
})
