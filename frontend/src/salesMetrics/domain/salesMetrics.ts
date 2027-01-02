// Indicadores de vendas (data-model.md da etapa 23). Sem React, Redux nem HTTP.
// Todos os números vêm do backend; dinheiro é sempre texto decimal exato.
import type { CatalogErrorKind } from '../../catalog/domain/category'
import type { Money, OrderStatus } from '../../orders/domain/order'

export interface StatusMetrics {
  readonly status: OrderStatus
  readonly orders: number
  readonly total: Money
}

/** Custo guardado na venda e lucro estimado (ADR-042); só das peças com custo. */
export interface SalesCosts {
  readonly unitsWithCost: number
  readonly unitsWithoutCost: number
  /** Linhas das peças com custo, após desconto e sem frete. */
  readonly revenueWithCost: Money
  readonly cost: Money
  /** Pode ser negativo; `null` quando nenhuma peça vendida tem custo. */
  readonly profit: string | null
  readonly marginPercent: string | null
}

export interface DailyMetrics {
  readonly date: string
  readonly orders: number
  readonly total: Money
  readonly costs: SalesCosts | null
}

export interface TopProduct {
  /** `null`: produto apagado. */
  readonly productId: string | null
  readonly productName: string
  readonly units: number
  /** Valor das linhas após desconto, sem frete. */
  readonly revenue: Money
  readonly costs: SalesCosts | null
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
  /** Peças vendidas. */
  readonly units: number
  /** `null`, aqui e em cada linha, para quem não vê custos no catálogo. */
  readonly costs: SalesCosts | null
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
