import { createAuthorizedClient } from '../../api/client'
import type { components, paths as OrdersPaths } from '../../api/generated/orders'
import {
  attempt as catalogAttempt,
  COMMON_ERRORS,
  isRecord,
  type StatusMap,
} from '../../catalog/infrastructure/catalogHttp'
import { isProductId } from '../../catalog/domain/product'
import type { CredentialStore } from '../../identity/application/ports'
import { parseRetryAfter } from '../../identity/domain/rateLimit'
import { ORDER_STATUSES } from '../../orders/domain/order'
import { parseReportDate } from '../../shared/domain/reportPeriod'
import type { Result, SalesMetricsGateway } from '../application/ports'
import type { SalesCosts, SalesMetrics } from '../domain/salesMetrics'

export interface HttpSalesMetricsGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

type Dto = components['schemas']['SalesMetrics']

const METRICS = '/api/v1/admin/sales/metrics'

// contracts/sales-metrics-gateway.md. Status não listado vira `unexpected`.
const ERRORS: StatusMap = { ...COMMON_ERRORS, 422: 'validation' }

// Validação estrita: um campo fora do contrato invalida a resposta inteira.
type Check = (value: unknown) => boolean

const text: Check = (value) => typeof value === 'string'
const nullable =
  (check: Check): Check =>
  (value) =>
    value === null || check(value)
const integer: Check = (value) => Number.isSafeInteger(value) && (value as number) >= 0
const money: Check = (value) => typeof value === 'string' && /^[0-9]+\.[0-9]{2}$/.test(value)
const signed: Check = (value) => typeof value === 'string' && /^-?[0-9]+\.[0-9]{2}$/.test(value)
const date: Check = (value) => typeof value === 'string' && parseReportDate(value) !== null
const uuid: Check = (value) => typeof value === 'string' && isProductId(value)
const shape =
  (fields: Record<string, Check>): Check =>
  (value) =>
    isRecord(value) && Object.entries(fields).every(([name, check]) => check(value[name]))
const list =
  (check: Check): Check =>
  (value) =>
    Array.isArray(value) && value.every(check)

const costs = nullable(
  shape({
    units_with_cost: integer,
    units_without_cost: integer,
    revenue_with_cost: money,
    cost: money,
    profit: nullable(signed),
    margin_percent: nullable(signed),
  }),
)

const isStatusRow = shape({
  status: (value) => (ORDER_STATUSES as readonly unknown[]).includes(value),
  orders: integer,
  total: money,
})

/** Os quatro estados, cada um uma vez. */
const byStatus: Check = (value) =>
  list(isStatusRow)(value) &&
  (value as Dto['by_status']).length === ORDER_STATUSES.length &&
  new Set((value as Dto['by_status']).map((row) => row.status)).size === ORDER_STATUSES.length

const isMetrics = shape({
  from: date,
  to: date,
  timezone: text,
  currency: (value) => value === 'BRL',
  orders: integer,
  total: money,
  subtotal: money,
  discount: money,
  shipping_fee: money,
  average_order_value: nullable(money),
  units: integer,
  costs,
  by_status: byStatus,
  daily: list(shape({ date, orders: integer, total: money, costs })),
  top_products: list(
    shape({
      product_id: nullable(uuid),
      product_name: text,
      units: integer,
      revenue: money,
      costs,
    }),
  ),
})

const toCosts = (dto: Dto['costs']): SalesCosts | null =>
  dto && {
    unitsWithCost: dto.units_with_cost,
    unitsWithoutCost: dto.units_without_cost,
    revenueWithCost: dto.revenue_with_cost,
    cost: dto.cost,
    profit: dto.profit,
    marginPercent: dto.margin_percent,
  }

const toMetrics = (dto: Dto): SalesMetrics => ({
  from: dto.from,
  to: dto.to,
  timeZone: dto.timezone,
  currency: dto.currency,
  orders: dto.orders,
  total: dto.total,
  subtotal: dto.subtotal,
  discount: dto.discount,
  shippingFee: dto.shipping_fee,
  averageOrderValue: dto.average_order_value,
  units: dto.units,
  costs: toCosts(dto.costs),
  byStatus: dto.by_status.map(({ status, orders, total }) => ({ status, orders, total })),
  daily: dto.daily.map(({ date, orders, total, costs }) => ({
    date,
    orders,
    total,
    costs: toCosts(costs),
  })),
  topProducts: dto.top_products.map((product) => ({
    productId: product.product_id,
    productName: product.product_name,
    units: product.units,
    revenue: product.revenue,
    costs: toCosts(product.costs),
  })),
})

function failureFrom(response: Response): Result<never> {
  // `429` não está no contrato; a constituição exige respeitar `Retry-After`.
  if (response.status === 429)
    return {
      ok: false,
      error: {
        kind: 'unavailable',
        retryAfterSeconds: parseRetryAfter(response.headers.get('Retry-After')),
      },
    }
  return { ok: false, error: { kind: ERRORS[response.status] ?? 'unexpected' } }
}

/** Gateway dos indicadores sobre o cliente tipado autenticado. Nada é registrado em log. */
export function createHttpSalesMetricsGateway(
  options: HttpSalesMetricsGatewayOptions,
): SalesMetricsGateway {
  const client = createAuthorizedClient<OrdersPaths>(options)

  return {
    getSalesMetrics: (query, signal) =>
      catalogAttempt(async () => {
        try {
          const { data, response } = await client.GET(METRICS, {
            params: { query: { from: query.from, to: query.to, top: query.top } },
            signal,
          })
          if (response.status !== 200) return failureFrom(response) as never
          const body: unknown = data
          if (!isMetrics(body)) return { ok: false, error: { kind: 'unexpected' } }
          return { ok: true, value: toMetrics(body as Dto) as never }
        } catch (error) {
          if (signal?.aborted) return { ok: false, error: { kind: 'network' } }
          throw error
        }
      }) as Promise<Result<SalesMetrics>>,
  }
}
