import { createSlice, type Draft, type UnknownAction } from '@reduxjs/toolkit'
import { hasNextPage } from '../../catalog/domain/listPagination'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  loadAvailability,
  loadMaterialUsage,
  loadOrder,
  loadOrders,
  type OrderFilters,
} from '../application/orderThunks'
import { ORDERS_PAGE_SIZE } from '../domain/productionPagination'
import type { Order, OrderAvailability, OrderSummary } from '../domain/productionOrder'
import type { MaterialUsageLine } from '../domain/productionRecord'
import type { Loadable, LoadedPage } from './loadable'

export interface OrdersPage extends LoadedPage<OrderSummary> {
  filters: OrderFilters
}

/** data-model.md → slice `productionOrders`. Dados da loja ativa, só em memória. */
export interface ProductionOrdersState {
  general: Loadable<OrdersPage>
  byVariant: Record<string, Loadable<OrdersPage>>
  orders: Record<string, Loadable<Order>>
  availability: Record<string, Loadable<OrderAvailability>>
  usage: Record<string, Loadable<MaterialUsageLine[]>>
  /** Transição em curso, por ordem. */
  writing: Record<string, boolean>
}

export const initialProductionOrdersState: ProductionOrdersState = {
  general: { status: 'idle' },
  byVariant: {},
  orders: {},
  availability: {},
  usage: {},
  writing: {},
}

type Entries<T> = Record<string, Loadable<T>>

/** Início de uma consulta: mantém o valor anterior (sem piscar) e marca a requisição vigente. */
function start<T>(entries: Draft<Entries<T>>, key: string, requestId: string) {
  const previous = entries[key] as Loadable<T> | undefined
  entries[key] = { ...previous, status: 'loading', requestId } as Draft<Loadable<T>>
}

/** Fim com sucesso: só a requisição vigente grava (as obsoletas são ignoradas). */
function finish<T>(entries: Draft<Entries<T>>, key: string, requestId: string, value: T) {
  const entry = entries[key] as Loadable<T> | undefined
  if (entry?.requestId !== requestId) return
  entries[key] = { status: 'ready', value, requestId } as Draft<Loadable<T>>
}

/** Fim com falha: descartes (troca de loja ou de sessão) não gravam erro. */
function fail<T>(
  entries: Draft<Entries<T>>,
  key: string,
  requestId: string,
  discarded: boolean,
  error: Loadable<T>['error'],
) {
  const entry = entries[key] as Loadable<T> | undefined
  if (entry?.requestId !== requestId || discarded) return
  entries[key] = {
    status: 'failed',
    value: entry.value,
    error: error ?? { kind: 'unexpected' },
    requestId,
  } as Draft<Loadable<T>>
}

export const ORDER_WRITE_PREFIX = 'production/orders/write/'

const isOrderWrite = (phase: 'pending' | 'fulfilled' | 'rejected') => (action: UnknownAction) =>
  action.type.startsWith(ORDER_WRITE_PREFIX) && action.type.endsWith(`/${phase}`)

const writeId = (action: UnknownAction): string =>
  (action as unknown as { meta: { arg: { id: string } } }).meta.arg.id

export const productionOrdersSlice = createSlice({
  name: 'productionOrders',
  initialState: initialProductionOrdersState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialProductionOrdersState)
      .addCase(sessionEnded, () => initialProductionOrdersState)
      // Listas: a geral é um único slot; as da variante, um por variante.
      .addCase(loadOrders.pending, (state, action) => {
        const { variantId } = action.meta.arg
        if (variantId === null) {
          const previous = state.general
          state.general = { ...previous, status: 'loading', requestId: action.meta.requestId }
        } else start(state.byVariant, variantId, action.meta.requestId)
      })
      .addCase(loadOrders.fulfilled, (state, action) => {
        const { variantId, page, filters } = action.meta.arg
        const value: OrdersPage = {
          page,
          filters,
          items: action.payload,
          hasNext: hasNextPage(action.payload.length, page, ORDERS_PAGE_SIZE),
        }
        if (variantId === null) {
          if (state.general.requestId !== action.meta.requestId) return
          state.general = { status: 'ready', value, requestId: action.meta.requestId }
        } else finish(state.byVariant, variantId, action.meta.requestId, value)
      })
      .addCase(loadOrders.rejected, (state, action) => {
        const { variantId } = action.meta.arg
        const discarded = action.meta.discarded ?? false
        if (variantId === null) {
          if (state.general.requestId !== action.meta.requestId || discarded) return
          state.general = {
            status: 'failed',
            value: state.general.value,
            error: action.payload ?? { kind: 'unexpected' },
            requestId: action.meta.requestId,
          }
        } else fail(state.byVariant, variantId, action.meta.requestId, discarded, action.payload)
      })
      .addCase(loadOrder.pending, (state, action) =>
        start(state.orders, action.meta.arg.id, action.meta.requestId),
      )
      .addCase(loadOrder.fulfilled, (state, action) =>
        finish(state.orders, action.meta.arg.id, action.meta.requestId, action.payload),
      )
      .addCase(loadOrder.rejected, (state, action) =>
        fail(
          state.orders,
          action.meta.arg.id,
          action.meta.requestId,
          action.meta.discarded ?? false,
          action.payload,
        ),
      )
      .addCase(loadAvailability.pending, (state, action) =>
        start(state.availability, action.meta.arg.id, action.meta.requestId),
      )
      .addCase(loadAvailability.fulfilled, (state, action) =>
        finish(state.availability, action.meta.arg.id, action.meta.requestId, action.payload),
      )
      .addCase(loadAvailability.rejected, (state, action) =>
        fail(
          state.availability,
          action.meta.arg.id,
          action.meta.requestId,
          action.meta.discarded ?? false,
          action.payload,
        ),
      )
      .addCase(loadMaterialUsage.pending, (state, action) =>
        start(state.usage, action.meta.arg.id, action.meta.requestId),
      )
      .addCase(loadMaterialUsage.fulfilled, (state, action) =>
        finish(state.usage, action.meta.arg.id, action.meta.requestId, action.payload),
      )
      .addCase(loadMaterialUsage.rejected, (state, action) =>
        fail(
          state.usage,
          action.meta.arg.id,
          action.meta.requestId,
          action.meta.discarded ?? false,
          action.payload,
        ),
      )
      // Transição em curso por ordem (um botão desabilitado por vez): todo thunk de transição
      // usa o prefixo `production/orders/write/` e recebe `{ id }`.
      .addMatcher(isOrderWrite('pending'), (state, action) => {
        state.writing[writeId(action)] = true
      })
      .addMatcher(
        (action: UnknownAction) =>
          isOrderWrite('fulfilled')(action) || isOrderWrite('rejected')(action),
        (state, action) => {
          delete state.writing[writeId(action)]
        },
      )
  },
})
