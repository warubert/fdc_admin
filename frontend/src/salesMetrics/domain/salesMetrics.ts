// Indicadores de vendas (data-model.md da etapa 23). Sem React, Redux nem HTTP.
// Todos os números vêm do backend; dinheiro é sempre texto decimal exato.
import type { CatalogErrorKind } from '../../catalog/domain/category'
import type { Money, OrderStatus } from '../../orders/domain/order'

export interface StatusMetrics {
  readonly status: OrderStatus
  readonly orders: number
  readonly total: Money
}

export interface DailyMetrics {
  readonly date: string
  readonly orders: number
  readonly total: Money
}

export interface TopProduct {
  /** `null`: produto apagado. */
  readonly productId: string | null
  readonly productName: string
  readonly units: number
  /** Valor das linhas após desconto, sem frete. */
  readonly revenue: Money
}

export interface SalesMetrics {
  readonly from: string
  readonly to: string
  readonly timeZone: string
  readonly currency: 'BRL'
  /** Vendas: pedidos confirmados. */
  readonly orders: number
  readonly total: Money
  readonly subtotal: Money
  readonly discount: Money
  readonly shippingFee: Money
  /** `null` sem vendas. */
  readonly averageOrderValue: Money | null
  readonly byStatus: readonly StatusMetrics[]
  readonly daily: readonly DailyMetrics[]
  readonly topProducts: readonly TopProduct[]
}

export interface SalesMetricsError {
  readonly kind: CatalogErrorKind
  readonly retryAfterSeconds?: number
  readonly retryUntil?: number
}

export const hasSales = (metrics: SalesMetrics): boolean => metrics.orders > 0
