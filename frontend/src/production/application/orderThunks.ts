import { pageOffset } from '../../catalog/domain/listPagination'
import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit'
import type { IdentityDeps } from '../../identity/application/ports'
import type { IdentityRootState } from '../../identity/state/types'
import { canQueryAvailability } from '../domain/orderActions'
import { ORDERS_PAGE_SIZE } from '../domain/productionPagination'
import type {
  CivilDate,
  CreateOrderRequest,
  OperationAction,
  Order,
  OrderAvailability,
  OrderStatus,
  OrderSummary,
  UpdateOrderRequest,
} from '../domain/productionOrder'
import type { MaterialUsageLine } from '../domain/productionRecord'
import { productionThunks } from './productionThunk'
import type { ProductionDeps } from './ports'

export const createProductionThunk = productionThunks<ProductionDeps>()

export interface OrderFilters {
  status: OrderStatus | null
  dueFrom: CivilDate | null
  dueTo: CivilDate | null
}

export const NO_FILTERS: OrderFilters = { status: null, dueFrom: null, dueTo: null }

export interface LoadOrdersArg {
  /** `null` = lista geral; senão, ordens da variante. */
  variantId: string | null
  page: number
  filters: OrderFilters
}

/** Página de ordens (geral ou de uma variante), mais recentes conforme a API. */
export const loadOrders = createProductionThunk<OrderSummary[], LoadOrdersArg>(
  'production/orders/loadPage',
  ({ variantId, page, filters }, extra) =>
    extra.productionGateway.listOrders(
      {
        ...filters,
        variantId,
        limit: ORDERS_PAGE_SIZE,
        offset: pageOffset(page, ORDERS_PAGE_SIZE),
      },
      extra.requestScope.signal(),
    ),
)

export const loadOrder = createProductionThunk<Order, { id: string }>(
  'production/orders/load',
  ({ id }, extra) => extra.productionGateway.getOrder(id, extra.requestScope.signal()),
)

export const loadAvailability = createProductionThunk<OrderAvailability, { id: string }>(
  'production/orders/availability',
  ({ id }, extra) => extra.productionGateway.getAvailability(id, extra.requestScope.signal()),
)

export const loadMaterialUsage = createProductionThunk<MaterialUsageLine[], { id: string }>(
  'production/orders/usage',
  ({ id }, extra) => extra.productionGateway.getMaterialUsage(id, extra.requestScope.signal()),
)

/** Chave de idempotência nova para uma intenção de escrita (gerador injetado no store). */
export const issueProductionIdempotencyKey =
  (): ThunkAction<string, IdentityRootState, IdentityDeps & ProductionDeps, UnknownAction> =>
  (_dispatch, _getState, extra) =>
    extra.newIdempotencyKey()

/** Uma criação por chamada, com a chave da intenção; nunca repetida automaticamente. */
export const createOrder = createProductionThunk<
  Order,
  { key: string; request: CreateOrderRequest }
>('production/orders/create', ({ key, request }, extra) =>
  extra.productionGateway.createOrder(key, request),
)

type After<Arg extends { id: string }> = NonNullable<
  Parameters<typeof createProductionThunk<Order, Arg>>[2]
>

/**
 * Recarga depois de uma transição (research R10): a ordem sempre (sucesso ou conflito de
 * estado); a disponibilidade quando a ordem a tem (planejada em diante) ou quando faltou
 * material. Falha de rede ou resposta inesperada não recarrega: a pessoa escolhe.
 */
export const reloadAfterWrite: After<{ id: string }> = async (arg, outcome, { dispatch }) => {
  const reloads: Promise<unknown>[] = []
  if (outcome.ok) {
    reloads.push(dispatch(loadOrder({ id: arg.id })))
    if (canQueryAvailability(outcome.value.status)) {
      reloads.push(dispatch(loadAvailability({ id: arg.id })))
    }
  } else if (outcome.error.kind === 'conflict') {
    reloads.push(dispatch(loadOrder({ id: arg.id })))
    if (outcome.error.code === 'insufficient_availability') {
      reloads.push(dispatch(loadAvailability({ id: arg.id })))
    }
  }
  await Promise.all(reloads)
}

export const WRITE = 'production/orders/write'
export const write = <Arg extends { id: string }>(
  name: string,
  call: (
    arg: Arg,
    extra: Parameters<Parameters<typeof createProductionThunk<Order, Arg>>[1]>[1],
  ) => ReturnType<Parameters<typeof createProductionThunk<Order, Arg>>[1]>,
) => createProductionThunk<Order, Arg>(`${WRITE}/${name}`, call, reloadAfterWrite)

export const updateOrder = write<{ id: string; request: UpdateOrderRequest }>(
  'update',
  ({ id, request }, extra) => extra.productionGateway.updateOrder(id, request),
)
export const refreshSpecification = write<{ id: string; revision: number }>(
  'refresh',
  ({ id, revision }, extra) => extra.productionGateway.refreshSpecification(id, revision),
)
export const planOrder = write<{ id: string; revision: number }>(
  'plan',
  ({ id, revision }, extra) => extra.productionGateway.planOrder(id, revision),
)
export const releaseOrder = write<{ id: string }>('release', ({ id }, extra) =>
  extra.productionGateway.releaseOrder(id),
)
export const cancelOrder = write<{ id: string; reason: string }>(
  'cancel',
  ({ id, reason }, extra) => extra.productionGateway.cancelOrder(id, reason),
)
export const startOrder = write<{ id: string }>('start', ({ id }, extra) =>
  extra.productionGateway.startOrder(id),
)
export const pauseOrder = write<{ id: string; reason: string }>('pause', ({ id, reason }, extra) =>
  extra.productionGateway.pauseOrder(id, reason),
)
export const resumeOrder = write<{ id: string }>('resume', ({ id }, extra) =>
  extra.productionGateway.resumeOrder(id),
)

/** Início, pausa, retomada e conclusão de uma operação; a ordem é recarregada depois. */
export const operationTransition = createProductionThunk<
  void,
  { id: string; operationId: string; action: OperationAction }
>(
  `${WRITE}/operation`,
  ({ id, operationId, action }, extra) =>
    extra.productionGateway.operationTransition(id, operationId, action),
  async (arg, outcome, { dispatch }) => {
    if (outcome.ok || outcome.error.kind === 'conflict') {
      await dispatch(loadOrder({ id: arg.id }))
    }
  },
)
