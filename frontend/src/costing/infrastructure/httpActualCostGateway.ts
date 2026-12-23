import { createAuthorizedClient } from '../../api/client'
import type { paths as CostingPaths } from '../../api/generated/costing'
import type { CredentialStore } from '../../identity/application/ports'
import { REPORT_PAGE_SIZE, reportOffset } from '../../shared/domain/reportPagination'
import type { ActualCostGateway } from '../application/ports'
import type { CostReportQuery } from '../domain/costReports'
import {
  toActualCost,
  toOrderCostReportPage,
  toVariance,
  toVariantCostReportPage,
} from './actualCostDto'
import { attempt, costingErrorFrom, unexpected } from './costingHttp'

export interface HttpActualCostGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

const ACTUAL = '/api/v1/admin/costing/production-orders/{order_id}/actual-cost'
const VARIANCE = '/api/v1/admin/costing/production-orders/{order_id}/variance'
const ORDER_REPORT = '/api/v1/admin/costing/reports/production-orders'
const VARIANT_REPORT = '/api/v1/admin/costing/reports/variants'

const period = ({ from, to, page }: CostReportQuery) => ({
  closed_from: from,
  closed_to: to,
  limit: REPORT_PAGE_SIZE,
  offset: reportOffset(page),
})

/** Gateway do custo real e relatórios sobre o cliente tipado autenticado. Só consultas. */
export function createHttpActualCostGateway(
  options: HttpActualCostGatewayOptions,
): ActualCostGateway {
  const client = createAuthorizedClient<CostingPaths>(options)

  return {
    getActualCost: (orderId, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(ACTUAL, {
          params: { path: { order_id: orderId } },
          signal,
        })
        if (response.status !== 200) return costingErrorFrom(response, error, 'getActualCost')
        const value = toActualCost(data as unknown)
        return value && value.orderId === orderId ? { ok: true as const, value } : unexpected()
      }),

    getVariance: (orderId, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(VARIANCE, {
          params: { path: { order_id: orderId } },
          signal,
        })
        if (response.status !== 200) return costingErrorFrom(response, error, 'getVariance')
        const value = toVariance(data as unknown)
        return value && value.orderId === orderId ? { ok: true as const, value } : unexpected()
      }),

    listOrderCostReport: (query, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(ORDER_REPORT, {
          params: {
            query: {
              ...period(query),
              ...(query.variantId ? { variant_id: query.variantId } : {}),
            },
          },
          signal,
        })
        if (response.status !== 200) {
          return costingErrorFrom(response, error, 'listOrderCostReport')
        }
        const value = toOrderCostReportPage(data as unknown)
        return value ? { ok: true as const, value } : unexpected()
      }),

    listVariantCostReport: (query, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(VARIANT_REPORT, {
          params: { query: period(query) },
          signal,
        })
        if (response.status !== 200) {
          return costingErrorFrom(response, error, 'listVariantCostReport')
        }
        const value = toVariantCostReportPage(data as unknown)
        return value ? { ok: true as const, value } : unexpected()
      }),
  }
}
