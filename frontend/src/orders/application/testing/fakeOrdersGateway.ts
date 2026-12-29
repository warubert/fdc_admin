// Apenas para testes: gateway de pedidos programável, que registra corpo e chave de cada chamada.
import type { OrderDetail, OrderError, OrderSummary, Shipment } from '../../domain/order'
import type {
  CancelRequest,
  EventRequest,
  OrderListQuery,
  OrdersGateway,
  Result,
  ShipRequest,
} from '../ports'

export interface FakeOrdersCalls {
  listOrders: OrderListQuery[]
  getOrder: string[]
  confirmOrder: string[]
  cancelOrder: { orderId: string; request: CancelRequest }[]
  shipOrder: { orderId: string; request: ShipRequest; key: string }[]
  appendShipmentEvent: { orderId: string; request: EventRequest; key: string }[]
}

export const orderSummary = (overrides: Partial<OrderSummary> = {}): OrderSummary => ({
  id: '0b7a1f2e-2f0c-4a53-9f55-0a2d7a3b6c11',
  number: 42,
  status: 'awaiting_payment',
  paymentStatus: 'pending',
  fulfillmentStatus: 'unfulfilled',
  contactName: 'Maria Teste',
  customerId: null,
  itemCount: 2,
  total: '115.90',
  createdAt: '2026-12-28T13:00:00Z',
  expiresAt: '2026-12-31T13:00:00Z',
  ...overrides,
})

export const shipment = (overrides: Partial<Shipment> = {}): Shipment => ({
  id: '5c1f3c0e-9e43-4a40-8f7b-7d9c5f0a2b11',
  status: 'shipped',
  carrier: 'Correios',
  trackingCode: 'BR123',
  shippedAt: '2026-12-29T11:00:00Z',
  events: [
    {
      position: 1,
      kind: 'shipped',
      occurredAt: '2026-12-29T11:00:00Z',
      recordedAt: '2026-12-29T11:00:00Z',
      description: null,
      carrier: 'Correios',
      trackingCode: 'BR123',
    },
  ],
  ...overrides,
})

export const orderDetail = (overrides: Partial<OrderDetail> = {}): OrderDetail => ({
  id: '0b7a1f2e-2f0c-4a53-9f55-0a2d7a3b6c11',
  number: 42,
  status: 'awaiting_payment',
  paymentStatus: 'pending',
  fulfillmentStatus: 'unfulfilled',
  createdAt: '2026-12-28T13:00:00Z',
  expiresAt: '2026-12-31T13:00:00Z',
  confirmedAt: null,
  cancelledAt: null,
  cancelReason: null,
  cancelNote: null,
  customerId: null,
  items: [
    {
      productId: '6f1c3f0e-6a0a-4a52-9d4a-0f3c3a1d2b10',
      variantId: '8a2d4e10-7b1b-4b63-8e5b-1a4d4b2e3c21',
      productName: 'Camiseta',
      variantName: 'Azul M',
      sku: 'CAM-AZ-M',
      options: [{ name: 'Cor', value: 'Azul' }],
      quantity: 2,
      unitPrice: '50.00',
      lineSubtotal: '100.00',
      discount: '0.00',
      lineTotal: '100.00',
      requiresHeight: false,
      heightCm: null,
    },
  ],
  subtotal: '100.00',
  discount: '0.00',
  shippingFee: '15.90',
  total: '115.90',
  coupon: null,
  shipping: {
    methodName: 'Entrega padrão',
    fee: '15.90',
    earliestDate: '2027-01-02',
    latestDate: '2027-01-06',
    estimateOnly: true,
  },
  contact: { name: 'Maria Teste', email: 'maria@example.test', phone: '11999990000' },
  shippingAddress: {
    recipientName: 'Maria Teste',
    postalCode: '01310100',
    street: 'Avenida Exemplo',
    number: '100',
    complement: null,
    district: 'Centro',
    city: 'São Paulo',
    state: 'SP',
    country: 'BR',
  },
  shipment: null,
  ...overrides,
})

export const ordersOk = <T>(value: T): Result<T> => ({ ok: true, value })
export const ordersFail = (
  kind: OrderError['kind'],
  extra: Omit<OrderError, 'kind'> = {},
): Result<never> => ({ ok: false, error: { kind, ...extra } })

type Reply<T> = Result<T> | (() => Result<T> | Promise<Result<T>>)

export interface FakeOrdersResults {
  listOrders: Reply<{ items: OrderSummary[] }>
  getOrder: Reply<OrderDetail>
  confirmOrder: Reply<OrderDetail>
  cancelOrder: Reply<OrderDetail>
  shipOrder: Reply<Shipment>
  appendShipmentEvent: Reply<Shipment>
}

export type FakeOrdersGateway = OrdersGateway & {
  calls: FakeOrdersCalls
  respond: <K extends keyof FakeOrdersResults>(
    operation: K,
    ...replies: FakeOrdersResults[K][]
  ) => void
}

/** Cada operação consome a sequência de respostas; a última se repete. */
export function createFakeOrdersGateway(
  initial: Partial<FakeOrdersResults> = {},
): FakeOrdersGateway {
  const queues: { [K in keyof FakeOrdersResults]: FakeOrdersResults[K][] } = {
    listOrders: [initial.listOrders ?? ordersOk({ items: [orderSummary()] })],
    getOrder: [initial.getOrder ?? ordersOk(orderDetail())],
    confirmOrder: [initial.confirmOrder ?? ordersOk(orderDetail({ status: 'confirmed' }))],
    cancelOrder: [initial.cancelOrder ?? ordersOk(orderDetail({ status: 'cancelled' }))],
    shipOrder: [initial.shipOrder ?? ordersOk(shipment())],
    appendShipmentEvent: [initial.appendShipmentEvent ?? ordersOk(shipment())],
  }
  const calls: FakeOrdersCalls = {
    listOrders: [],
    getOrder: [],
    confirmOrder: [],
    cancelOrder: [],
    shipOrder: [],
    appendShipmentEvent: [],
  }

  function next<T>(operation: keyof FakeOrdersResults): Promise<Result<T>> {
    const queue = queues[operation] as unknown as Reply<T>[]
    const reply = queue.length > 1 ? (queue.shift() as Reply<T>) : queue[0]
    return Promise.resolve(typeof reply === 'function' ? reply() : reply)
  }

  return {
    calls,
    respond(operation, ...replies) {
      ;(queues as Record<string, unknown[]>)[operation] = replies
    },
    listOrders: (query) => {
      calls.listOrders.push(query)
      return next('listOrders')
    },
    getOrder: (orderId) => {
      calls.getOrder.push(orderId)
      return next('getOrder')
    },
    confirmOrder: (orderId) => {
      calls.confirmOrder.push(orderId)
      return next('confirmOrder')
    },
    cancelOrder: (orderId, request) => {
      calls.cancelOrder.push({ orderId, request })
      return next('cancelOrder')
    },
    shipOrder: (orderId, request, key) => {
      calls.shipOrder.push({ orderId, request, key })
      return next('shipOrder')
    },
    appendShipmentEvent: (orderId, request, key) => {
      calls.appendShipmentEvent.push({ orderId, request, key })
      return next('appendShipmentEvent')
    },
  }
}
