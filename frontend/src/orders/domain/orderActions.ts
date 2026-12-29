// O que a tela oferece (research R9). Só orienta: o `409` do servidor decide.
import type { OrderDetail } from './order'

export const MAX_SHIPMENT_EVENTS = 200

type Order = Pick<OrderDetail, 'status' | 'fulfillmentStatus' | 'shipment'>

const unshipped = (order: Order) =>
  order.fulfillmentStatus === 'unfulfilled' && order.shipment === null

export const canOfferConfirm = (order: Order) => order.status === 'awaiting_payment'

export const canOfferCancel = (order: Order) =>
  order.status === 'awaiting_payment' || (order.status === 'confirmed' && unshipped(order))

export const canOfferShip = (order: Order) => order.status === 'confirmed' && unshipped(order)

export const canOfferEvent = ({ shipment }: Order) =>
  shipment !== null &&
  shipment.status !== 'delivered' &&
  shipment.status !== 'returned' &&
  shipment.events.length < MAX_SHIPMENT_EVENTS
