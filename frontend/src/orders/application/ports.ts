import type { Clock, RequestScope } from '../../identity/application/ports'
import type { OrderDetail, OrderError, OrderSummary, Shipment } from '../domain/order'
import type { OrderQuery } from '../domain/orderFilters'
import type { CancelRequest } from '../domain/cancelDraft'
import type { EventRequest, ShipRequest } from '../domain/shipmentDraft'

export type { CancelRequest, EventRequest, ShipRequest }
export type OrderListQuery = OrderQuery
export type Result<T, E = OrderError> = { ok: true; value: T } | { ok: false; error: E }

/** Porta dos pedidos; nunca lança exceções para respostas HTTP ou rede. */
export interface OrdersGateway {
  listOrders(
    query: OrderListQuery,
    signal?: AbortSignal,
  ): Promise<Result<{ items: OrderSummary[] }>>
  getOrder(orderId: string, signal?: AbortSignal): Promise<Result<OrderDetail>>
  /** Nunca repetido. */
  confirmOrder(orderId: string): Promise<Result<OrderDetail>>
  /** Nunca repetido. */
  cancelOrder(orderId: string, request: CancelRequest): Promise<Result<OrderDetail>>
  /** Nunca repetido automaticamente; o reenvio é do usuário, com a mesma chave. */
  shipOrder(
    orderId: string,
    request: ShipRequest,
    idempotencyKey: string,
  ): Promise<Result<Shipment>>
  appendShipmentEvent(
    orderId: string,
    request: EventRequest,
    idempotencyKey: string,
  ): Promise<Result<Shipment>>
}

export interface OrdersDeps {
  ordersGateway: OrdersGateway
  requestScope: RequestScope
  newIdempotencyKey: () => string
  clock: Clock
}
