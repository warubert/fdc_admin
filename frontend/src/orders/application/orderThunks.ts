import { catalogThunkCreator, settle } from '../../catalog/application/catalogThunk'
import type { ThunkTools } from '../../catalog/application/catalogThunk'
import { hasNextPage } from '../../catalog/domain/listPagination'
import type { OrderDetail, OrderError, OrderSummary, Shipment } from '../domain/order'
import { ORDERS_PAGE_SIZE, toOrderQuery, type OrderFilters } from '../domain/orderFilters'
import type { CancelRequest, EventRequest, OrdersDeps, Result, ShipRequest } from './ports'
import { shipmentReceived } from './orderEvents'

// As consultas usam o sinal do escopo de requisições; mutações não recebem sinal e nunca são
// repetidas automaticamente.

const createOrderThunk = catalogThunkCreator<OrdersDeps, OrderError>()

const DISCARDED: OrderError = { kind: 'unexpected' }

/** `429`: marca até quando os envios ficam bloqueados (`Retry-After`). */
function stamp(error: OrderError, now: number): OrderError {
  return error.retryAfterSeconds === undefined
    ? error
    : { ...error, retryUntil: now + error.retryAfterSeconds * 1000 }
}

export interface LoadedOrders {
  readonly items: OrderSummary[]
  readonly hasNext: boolean
}

export const loadOrders = createOrderThunk<LoadedOrders, { filters: OrderFilters; page: number }>(
  'orders/loadList',
  async ({ filters, page }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle<{ items: OrderSummary[] }, OrderError>(tools, () =>
      extra.ordersGateway.listOrders(toOrderQuery(filters, page), extra.requestScope.signal()),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    const { result } = outcome
    if (!result.ok)
      return rejectWithValue(stamp(result.error, extra.clock.now()), { discarded: false })
    const { items } = result.value
    return fulfillWithValue({ items, hasNext: hasNextPage(items.length, page, ORDERS_PAGE_SIZE) })
  },
)

export const loadOrder = createOrderThunk<OrderDetail, { orderId: string }>(
  'orders/loadDetail',
  async ({ orderId }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle<OrderDetail, OrderError>(tools, () =>
      extra.ordersGateway.getOrder(orderId, extra.requestScope.signal()),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    const { result } = outcome
    if (!result.ok)
      return rejectWithValue(stamp(result.error, extra.clock.now()), { discarded: false })
    return fulfillWithValue(result.value)
  },
)

/** Recusas que indicam que o estado exibido já não vale. */
const STALE: ReadonlySet<OrderError['reason']> = new Set([
  'order_transition_not_allowed',
  'shipment_closed',
])

/**
 * Executa uma ação. Quando o estado exibido já não vale (ou, sem chave de idempotência, o
 * resultado é incerto), relê o pedido; nunca repete a ação.
 */
async function act<T>(
  tools: ThunkTools & { extra: OrdersDeps },
  orderId: string,
  call: () => Promise<Result<T>>,
  rereadOnNetwork: boolean,
): Promise<{ discarded: true } | { discarded: false; result: Result<T> }> {
  const outcome = await settle<T, OrderError>(tools, call)
  if (outcome.discarded) return outcome
  const { result } = outcome
  if (result.ok) return outcome
  const { error } = result
  if (STALE.has(error.reason) || (rereadOnNetwork && error.kind === 'network')) {
    if (!(await reread(tools, orderId))) return { discarded: true }
  }
  return {
    discarded: false,
    result: { ok: false, error: stamp(error, tools.extra.clock.now()) },
  }
}

/** Relê o pedido; `false` quando a loja ou a sessão mudou durante a leitura. */
async function reread({ dispatch, getState }: ThunkTools, orderId: string): Promise<boolean> {
  const version = getState().identity.tenantContextVersion
  // O `dispatch` é o mesmo do store; o tipo do thunk só acrescenta as portas de pedidos.
  await (dispatch as (thunk: ReturnType<typeof loadOrder>) => Promise<unknown>)(
    loadOrder({ orderId }),
  )
  return getState().identity.tenantContextVersion === version
}

export const confirmOrder = createOrderThunk<OrderDetail, { orderId: string }>(
  'orders/confirm',
  async ({ orderId }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await act(tools, orderId, () => extra.ordersGateway.confirmOrder(orderId), true)
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(outcome.result.value)
  },
)

export const cancelOrder = createOrderThunk<
  OrderDetail,
  { orderId: string; request: CancelRequest }
>('orders/cancel', async ({ orderId, request }, tools) => {
  const { extra, rejectWithValue, fulfillWithValue } = tools
  const outcome = await act(
    tools,
    orderId,
    () => extra.ordersGateway.cancelOrder(orderId, request),
    true,
  )
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return fulfillWithValue(outcome.result.value)
})

export const shipOrder = createOrderThunk<
  Shipment,
  { orderId: string; request: ShipRequest; idempotencyKey: string }
>('orders/ship', async ({ orderId, request, idempotencyKey }, tools) => {
  const { extra, dispatch, rejectWithValue, fulfillWithValue } = tools
  const outcome = await act(
    tools,
    orderId,
    () => extra.ordersGateway.shipOrder(orderId, request, idempotencyKey),
    false,
  )
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  dispatch(shipmentReceived({ orderId, shipment: outcome.result.value }))
  // O atendimento é do pedido: só a releitura o informa.
  if (!(await reread(tools, orderId))) return rejectWithValue(DISCARDED, { discarded: true })
  return fulfillWithValue(outcome.result.value)
})

export const appendShipmentEvent = createOrderThunk<
  Shipment,
  { orderId: string; request: EventRequest; idempotencyKey: string }
>('orders/appendEvent', async ({ orderId, request, idempotencyKey }, tools) => {
  const { extra, dispatch, rejectWithValue, fulfillWithValue } = tools
  const outcome = await act(
    tools,
    orderId,
    () => extra.ordersGateway.appendShipmentEvent(orderId, request, idempotencyKey),
    false,
  )
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  dispatch(shipmentReceived({ orderId, shipment: outcome.result.value }))
  if (!(await reread(tools, orderId))) return rejectWithValue(DISCARDED, { discarded: true })
  return fulfillWithValue(outcome.result.value)
})

/** Chave nova para uma intenção de expedir ou acrescentar evento. */
export const issueOrderIdempotencyKey =
  () => (_dispatch: unknown, _getState: unknown, extra: Pick<OrdersDeps, 'newIdempotencyKey'>) =>
    extra.newIdempotencyKey()

/** Instante atual pelo relógio do store (valor inicial e validação dos campos de data). */
export const readOrderClock =
  () => (_dispatch: unknown, _getState: unknown, extra: Pick<OrdersDeps, 'clock'>) =>
    extra.clock.now()
