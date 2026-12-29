import type { FulfillmentStatus, OrderStatus, PaymentStatus } from '../domain/order'
import {
  FULFILLMENT_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../domain/orderLabels'
import { STATUS_BADGE_CLASS } from './orderStyles'

/** Pedido, pagamento e atendimento são estados separados (FR-010). */
export function OrderStatusBadges({
  status,
  paymentStatus,
  fulfillmentStatus,
}: {
  status: OrderStatus
  paymentStatus: PaymentStatus
  fulfillmentStatus: FulfillmentStatus
}) {
  return (
    <ul className="flex flex-wrap gap-2">
      <li className={STATUS_BADGE_CLASS}>Pedido: {ORDER_STATUS_LABELS[status]}</li>
      <li className={STATUS_BADGE_CLASS}>Pagamento: {PAYMENT_STATUS_LABELS[paymentStatus]}</li>
      <li className={STATUS_BADGE_CLASS}>
        Atendimento: {FULFILLMENT_STATUS_LABELS[fulfillmentStatus]}
      </li>
    </ul>
  )
}
