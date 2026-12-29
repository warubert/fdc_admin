// Pedidos da loja (data-model.md da etapa 21). Sem React, Redux nem HTTP.
// Dinheiro é sempre texto decimal exato; instantes são texto RFC 3339.
import type { CatalogErrorKind } from '../../catalog/domain/category'

export type Money = string

export const ORDER_STATUSES = ['awaiting_payment', 'confirmed', 'cancelled', 'expired'] as const
export const PAYMENT_STATUSES = ['pending', 'cancelled'] as const
export const FULFILLMENT_STATUSES = ['unfulfilled', 'shipped', 'delivered', 'returned'] as const
export const SHIPMENT_STATUSES = [
  'shipped',
  'in_transit',
  'out_for_delivery',
  'delivery_failed',
  'delivered',
  'returned',
] as const
export const EVENT_KINDS = [...SHIPMENT_STATUSES, 'info_corrected'] as const
/** Motivos que a loja pode escolher ao cancelar. */
export const STORE_CANCEL_REASONS = [
  'customer_request',
  'out_of_stock',
  'payment_not_received',
  'suspected_fraud',
  'other',
] as const
export const CANCEL_REASONS = [...STORE_CANCEL_REASONS, 'consumer_requested', 'expired'] as const

export type OrderStatus = (typeof ORDER_STATUSES)[number]
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]
export type FulfillmentStatus = (typeof FULFILLMENT_STATUSES)[number]
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number]
export type EventKind = (typeof EVENT_KINDS)[number]
export type AppendableEventKind = Exclude<EventKind, 'shipped'>
export type StoreCancelReason = (typeof STORE_CANCEL_REASONS)[number]
export type CancelReason = (typeof CANCEL_REASONS)[number]

export const APPENDABLE_EVENT_KINDS = EVENT_KINDS.filter(
  (kind): kind is AppendableEventKind => kind !== 'shipped',
)

export interface OrderSummary {
  readonly id: string
  readonly number: number
  readonly status: OrderStatus
  readonly paymentStatus: PaymentStatus
  readonly fulfillmentStatus: FulfillmentStatus
  readonly contactName: string
  readonly customerId: string | null
  readonly itemCount: number
  readonly total: Money
  readonly createdAt: string
  readonly expiresAt: string | null
}

export interface OrderItem {
  readonly productId: string | null
  readonly variantId: string | null
  readonly productName: string
  readonly variantName: string
  readonly sku: string
  readonly options: readonly { readonly name: string; readonly value: string }[]
  readonly quantity: number
  readonly unitPrice: Money
  readonly lineSubtotal: Money
  readonly discount: Money
  readonly lineTotal: Money
  readonly requiresHeight: boolean
  readonly heightCm: number | null
}

export interface ShipmentEvent {
  readonly position: number
  readonly kind: EventKind
  readonly occurredAt: string
  readonly recordedAt: string
  readonly description: string | null
  readonly carrier: string | null
  readonly trackingCode: string | null
}

export interface Shipment {
  readonly id: string
  readonly status: ShipmentStatus
  readonly carrier: string | null
  readonly trackingCode: string | null
  readonly shippedAt: string
  /** Do mais antigo ao mais novo. */
  readonly events: readonly ShipmentEvent[]
}

export interface OrderDetail {
  readonly id: string
  readonly number: number
  readonly status: OrderStatus
  readonly paymentStatus: PaymentStatus
  readonly fulfillmentStatus: FulfillmentStatus
  readonly createdAt: string
  readonly expiresAt: string | null
  readonly confirmedAt: string | null
  readonly cancelledAt: string | null
  readonly cancelReason: CancelReason | null
  readonly cancelNote: string | null
  readonly customerId: string | null
  readonly items: readonly OrderItem[]
  readonly subtotal: Money
  readonly discount: Money
  readonly shippingFee: Money
  readonly total: Money
  readonly coupon: {
    readonly code: string
    readonly discountType: string
    readonly discountValue: string
  } | null
  readonly shipping: {
    readonly methodName: string
    readonly fee: Money
    readonly earliestDate: string
    readonly latestDate: string
    readonly estimateOnly: boolean
  }
  readonly contact: {
    readonly name: string
    readonly email: string
    readonly phone: string | null
  }
  readonly shippingAddress: {
    readonly recipientName: string
    readonly postalCode: string
    readonly street: string
    readonly number: string
    readonly complement: string | null
    readonly district: string
    readonly city: string
    readonly state: string
    readonly country: string
  }
  readonly shipment: Shipment | null
}

export type OrderErrorReason =
  | 'order_transition_not_allowed'
  | 'insufficient_stock'
  | 'shipment_closed'
  | 'idempotency_key_conflict'

export interface OrderError {
  readonly kind: CatalogErrorKind
  readonly reason?: OrderErrorReason
  readonly retryAfterSeconds?: number
  /** Instante (ms) até o qual os envios ficam bloqueados; preenchido ao receber o `429`. */
  readonly retryUntil?: number
}
