import { createAuthorizedClient } from '../../api/client'
import type { components, paths as OrdersPaths } from '../../api/generated/orders'
import {
  attempt as catalogAttempt,
  COMMON_ERRORS,
  errorCode,
  isRecord,
  type StatusMap,
} from '../../catalog/infrastructure/catalogHttp'
import type { CredentialStore } from '../../identity/application/ports'
import { parseRetryAfter } from '../../identity/domain/rateLimit'
import type { OrdersGateway, Result } from '../application/ports'
import {
  CANCEL_REASONS,
  EVENT_KINDS,
  FULFILLMENT_STATUSES,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  SHIPMENT_STATUSES,
  type OrderDetail,
  type OrderErrorReason,
  type OrderSummary,
  type Shipment,
} from '../domain/order'

export interface HttpOrdersGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

type SummaryDto = components['schemas']['OrderSummary']
type DetailDto = components['schemas']['OrderDetail']
type ItemDto = components['schemas']['OrderItem']
type ShipmentDto = components['schemas']['Shipment']

const ORDERS = '/api/v1/admin/orders'
const ORDER = '/api/v1/admin/orders/{order_id}'
const CONFIRM = '/api/v1/admin/orders/{order_id}/confirm'
const CANCEL = '/api/v1/admin/orders/{order_id}/cancel'
const SHIPMENT = '/api/v1/admin/orders/{order_id}/shipment'
const EVENTS = '/api/v1/admin/orders/{order_id}/shipment/events'

// contracts/orders-gateway.md (research R7). Status não listado vira `unexpected`.
const LIST_ERRORS: StatusMap = { ...COMMON_ERRORS, 422: 'validation' }
const READ_ERRORS: StatusMap = { ...COMMON_ERRORS, 404: 'not_found' }
const CONFIRM_ERRORS: StatusMap = { ...READ_ERRORS, 409: 'conflict' }
const BODY_ERRORS: StatusMap = { ...CONFIRM_ERRORS, 413: 'validation', 422: 'validation' }

const TRANSITION: ReadonlySet<OrderErrorReason> = new Set(['order_transition_not_allowed'])
const SHIP_CONFLICTS: ReadonlySet<OrderErrorReason> = new Set([
  'order_transition_not_allowed',
  'insufficient_stock',
  'idempotency_key_conflict',
])
const EVENT_CONFLICTS: ReadonlySet<OrderErrorReason> = new Set([
  'shipment_closed',
  'order_transition_not_allowed',
  'idempotency_key_conflict',
])

const unexpected = { ok: false, error: { kind: 'unexpected' } } as const

// Validação estrita: um campo fora do contrato invalida a resposta inteira.
type Check = (value: unknown) => boolean

const text: Check = (value) => typeof value === 'string'
const nullable =
  (check: Check): Check =>
  (value) =>
    value === null || check(value)
const oneOf =
  (values: readonly string[]): Check =>
  (value) =>
    typeof value === 'string' && values.includes(value)
const integer: Check = (value) => Number.isSafeInteger(value) && (value as number) >= 0
const boolean: Check = (value) => typeof value === 'boolean'
const money: Check = (value) => typeof value === 'string' && /^[0-9]+\.[0-9]{2}$/.test(value)
const instant: Check = (value) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value))
const date: Check = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
const shape =
  (fields: Record<string, Check>): Check =>
  (value) =>
    isRecord(value) && Object.entries(fields).every(([name, check]) => check(value[name]))
const list =
  (check: Check): Check =>
  (value) =>
    Array.isArray(value) && value.every(check)

const HEADER_FIELDS = {
  id: text,
  number: integer,
  status: oneOf(ORDER_STATUSES),
  payment_status: oneOf(PAYMENT_STATUSES),
  fulfillment_status: oneOf(FULFILLMENT_STATUSES),
  customer_id: nullable(text),
  total: money,
  created_at: instant,
  expires_at: nullable(instant),
}

const isSummary = shape({ ...HEADER_FIELDS, contact_name: text, item_count: integer })

const isShipment = shape({
  id: text,
  status: oneOf(SHIPMENT_STATUSES),
  carrier: nullable(text),
  tracking_code: nullable(text),
  shipped_at: instant,
  events: list(
    shape({
      position: integer,
      kind: oneOf(EVENT_KINDS),
      occurred_at: instant,
      recorded_at: instant,
      description: nullable(text),
      carrier: nullable(text),
      tracking_code: nullable(text),
    }),
  ),
})

const isDetail = shape({
  ...HEADER_FIELDS,
  confirmed_at: nullable(instant),
  cancelled_at: nullable(instant),
  cancel_reason: nullable(oneOf(CANCEL_REASONS)),
  cancel_note: nullable(text),
  items: list(
    shape({
      product_id: nullable(text),
      variant_id: nullable(text),
      product_name: text,
      variant_name: text,
      sku: text,
      options: list(shape({ name: text, value: text })),
      quantity: integer,
      unit_price: money,
      line_subtotal: money,
      discount: money,
      line_total: money,
      requires_height: boolean,
      height_cm: nullable(integer),
    }),
  ),
  subtotal: money,
  discount: money,
  shipping_fee: money,
  coupon: nullable(shape({ code: text, discount_type: text, discount_value: text })),
  shipping: shape({
    method_name: text,
    fee: money,
    earliest_date: date,
    latest_date: date,
    estimate_only: boolean,
  }),
  contact: shape({ name: text, email: text, phone: nullable(text) }),
  shipping_address: shape({
    recipient_name: text,
    postal_code: text,
    street: text,
    number: text,
    complement: nullable(text),
    district: text,
    city: text,
    state: text,
    country: text,
  }),
  shipment: nullable(isShipment),
})

const toSummary = (dto: SummaryDto): OrderSummary => ({
  id: dto.id,
  number: dto.number,
  status: dto.status,
  paymentStatus: dto.payment_status,
  fulfillmentStatus: dto.fulfillment_status,
  contactName: dto.contact_name,
  customerId: dto.customer_id,
  itemCount: dto.item_count,
  total: dto.total,
  createdAt: dto.created_at,
  expiresAt: dto.expires_at,
})

const toShipment = (dto: ShipmentDto): Shipment => ({
  id: dto.id,
  status: dto.status,
  carrier: dto.carrier,
  trackingCode: dto.tracking_code,
  shippedAt: dto.shipped_at,
  // `actor_user_id` não é exibido e fica fora do domínio.
  events: dto.events.map((event) => ({
    position: event.position,
    kind: event.kind,
    occurredAt: event.occurred_at,
    recordedAt: event.recorded_at,
    description: event.description,
    carrier: event.carrier,
    trackingCode: event.tracking_code,
  })),
})

const toItem = (dto: ItemDto): OrderDetail['items'][number] => ({
  productId: dto.product_id,
  variantId: dto.variant_id,
  productName: dto.product_name,
  variantName: dto.variant_name,
  sku: dto.sku,
  options: dto.options.map(({ name, value }) => ({ name, value })),
  quantity: dto.quantity,
  unitPrice: dto.unit_price,
  lineSubtotal: dto.line_subtotal,
  discount: dto.discount,
  lineTotal: dto.line_total,
  requiresHeight: dto.requires_height,
  heightCm: dto.height_cm,
})

const toDetail = (dto: DetailDto): OrderDetail => ({
  id: dto.id,
  number: dto.number,
  status: dto.status,
  paymentStatus: dto.payment_status,
  fulfillmentStatus: dto.fulfillment_status,
  createdAt: dto.created_at,
  expiresAt: dto.expires_at,
  confirmedAt: dto.confirmed_at,
  cancelledAt: dto.cancelled_at,
  cancelReason: dto.cancel_reason,
  cancelNote: dto.cancel_note,
  customerId: dto.customer_id,
  items: dto.items.map(toItem),
  subtotal: dto.subtotal,
  discount: dto.discount,
  shippingFee: dto.shipping_fee,
  total: dto.total,
  coupon: dto.coupon && {
    code: dto.coupon.code,
    discountType: dto.coupon.discount_type,
    discountValue: dto.coupon.discount_value,
  },
  shipping: {
    methodName: dto.shipping.method_name,
    fee: dto.shipping.fee,
    earliestDate: dto.shipping.earliest_date,
    latestDate: dto.shipping.latest_date,
    estimateOnly: dto.shipping.estimate_only,
  },
  contact: { ...dto.contact },
  shippingAddress: {
    recipientName: dto.shipping_address.recipient_name,
    postalCode: dto.shipping_address.postal_code,
    street: dto.shipping_address.street,
    number: dto.shipping_address.number,
    complement: dto.shipping_address.complement,
    district: dto.shipping_address.district,
    city: dto.shipping_address.city,
    state: dto.shipping_address.state,
    country: dto.shipping_address.country,
  },
  shipment: dto.shipment && toShipment(dto.shipment),
})

const attempt = <T>(run: () => Promise<Result<T>>) =>
  catalogAttempt(run as never) as Promise<Result<T>>

function failureFrom(
  response: Response,
  map: StatusMap,
  body?: unknown,
  known?: ReadonlySet<OrderErrorReason>,
): Result<never> {
  // `429` não está no contrato; a constituição exige respeitar `Retry-After`.
  if (response.status === 429)
    return {
      ok: false,
      error: {
        kind: 'unavailable',
        retryAfterSeconds: parseRetryAfter(response.headers.get('Retry-After')),
      },
    }
  const kind = map[response.status] ?? 'unexpected'
  const reason = known && kind === 'conflict' ? errorCode(body, known) : undefined
  return { ok: false, error: reason ? { kind, reason } : { kind } }
}

interface Exchange {
  data?: unknown
  error?: unknown
  response: Response
}

function detailResult(
  { data, error, response }: Exchange,
  map: StatusMap,
  known?: ReadonlySet<OrderErrorReason>,
): Result<OrderDetail> {
  if (response.status !== 200) return failureFrom(response, map, error, known)
  return isDetail(data) ? { ok: true, value: toDetail(data as DetailDto) } : unexpected
}

/** `201` ou `200` (reenvio com a mesma chave). */
function shipmentResult(
  { data, error, response }: Exchange,
  known: ReadonlySet<OrderErrorReason>,
): Result<Shipment> {
  if (response.status !== 200 && response.status !== 201)
    return failureFrom(response, BODY_ERRORS, error, known)
  return isShipment(data) ? { ok: true, value: toShipment(data as ShipmentDto) } : unexpected
}

/**
 * Gateway dos pedidos sobre o cliente tipado autenticado. Só as consultas são repetidas após
 * renovar a sessão; nada é registrado em log.
 */
export function createHttpOrdersGateway(options: HttpOrdersGatewayOptions): OrdersGateway {
  const client = createAuthorizedClient<OrdersPaths>(options)
  const path = (orderId: string) => ({ order_id: orderId })

  return {
    listOrders: (query, signal) =>
      attempt(async () => {
        const { data, response } = await client.GET(ORDERS, { params: { query }, signal })
        if (response.status !== 200) return failureFrom(response, LIST_ERRORS)
        const body: unknown = data
        if (!isRecord(body) || !list(isSummary)(body.items)) return unexpected
        return { ok: true, value: { items: (body.items as SummaryDto[]).map(toSummary) } }
      }),

    getOrder: (orderId, signal) =>
      attempt(async () =>
        detailResult(
          await client.GET(ORDER, { params: { path: path(orderId) }, signal }),
          READ_ERRORS,
        ),
      ),

    confirmOrder: (orderId) =>
      attempt(async () =>
        detailResult(
          await client.POST(CONFIRM, { params: { path: path(orderId) } }),
          CONFIRM_ERRORS,
          TRANSITION,
        ),
      ),

    cancelOrder: (orderId, request) =>
      attempt(async () =>
        detailResult(
          await client.POST(CANCEL, { params: { path: path(orderId) }, body: request }),
          BODY_ERRORS,
          TRANSITION,
        ),
      ),

    shipOrder: (orderId, request, idempotencyKey) =>
      attempt(async () =>
        shipmentResult(
          await client.POST(SHIPMENT, {
            params: { path: path(orderId), header: { 'Idempotency-Key': idempotencyKey } },
            body: request,
          }),
          SHIP_CONFLICTS,
        ),
      ),

    appendShipmentEvent: (orderId, request, idempotencyKey) =>
      attempt(async () =>
        shipmentResult(
          await client.POST(EVENTS, {
            params: { path: path(orderId), header: { 'Idempotency-Key': idempotencyKey } },
            body: request,
          }),
          EVENT_CONFLICTS,
        ),
      ),
  }
}
