// Rótulos em português. Nenhum afirma que o pedido foi pago (ADR-035).
import type {
  CancelReason,
  EventKind,
  FulfillmentStatus,
  OrderStatus,
  PaymentStatus,
  ShipmentStatus,
} from './order'

export const ORDER_STATUS_LABELS: Readonly<Record<OrderStatus, string>> = {
  awaiting_payment: 'Aguardando pagamento',
  confirmed: 'Confirmado',
  cancelled: 'Cancelado',
  expired: 'Vencido',
}

export const PAYMENT_STATUS_LABELS: Readonly<Record<PaymentStatus, string>> = {
  pending: 'Pendente',
  cancelled: 'Cancelado',
}

export const FULFILLMENT_STATUS_LABELS: Readonly<Record<FulfillmentStatus, string>> = {
  unfulfilled: 'Não expedido',
  shipped: 'Expedido',
  delivered: 'Entregue',
  returned: 'Devolvido',
}

export const SHIPMENT_STATUS_LABELS: Readonly<Record<ShipmentStatus, string>> = {
  shipped: 'Expedido',
  in_transit: 'Em trânsito',
  out_for_delivery: 'Saiu para entrega',
  delivery_failed: 'Tentativa sem sucesso',
  delivered: 'Entregue',
  returned: 'Devolvido',
}

export const EVENT_KIND_LABELS: Readonly<Record<EventKind, string>> = {
  ...SHIPMENT_STATUS_LABELS,
  info_corrected: 'Correção de transportadora ou código',
}

export const CANCEL_REASON_LABELS: Readonly<Record<CancelReason, string>> = {
  customer_request: 'Pedido do cliente',
  out_of_stock: 'Falta de estoque',
  payment_not_received: 'Pagamento não recebido',
  suspected_fraud: 'Suspeita de fraude',
  other: 'Outro',
  consumer_requested: 'Pedido pelo comprador',
  expired: 'Vencimento do prazo',
}
