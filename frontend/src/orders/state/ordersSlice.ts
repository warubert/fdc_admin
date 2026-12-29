import { createSlice, type Draft } from '@reduxjs/toolkit'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { shipmentReceived } from '../application/orderEvents'
import {
  appendShipmentEvent,
  cancelOrder,
  confirmOrder,
  loadOrder,
  loadOrders,
  shipOrder,
} from '../application/orderThunks'
import type { OrderDetail, OrderError, OrderSummary } from '../domain/order'
import { EMPTY_FILTERS, orderListQueryString, type OrderFilters } from '../domain/orderFilters'

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'failed'
export type OrderActionKind = 'confirm' | 'cancel' | 'ship' | 'event'

/** data-model.md → slice `orders`. Pedidos da loja ativa, só em memória. */
export interface OrdersState {
  list: {
    status: LoadStatus
    /** Endereço (query string) da consulta guardada. */
    key: string | null
    filters: OrderFilters
    page: number
    items: OrderSummary[]
    hasNext: boolean
    error: OrderError | null
    requestId: string | null
    /** A loja mudou com a lista já aberta: a próxima consulta recomeça na página 1. */
    firstPageRequired: boolean
  }
  detail: {
    orderId: string | null
    status: LoadStatus
    data: OrderDetail | null
    error: OrderError | null
    requestId: string | null
  }
  action: {
    orderId: string | null
    kind: OrderActionKind | null
    status: 'idle' | 'pending' | 'failed'
    error: OrderError | null
  }
}

export const initialOrdersState: OrdersState = {
  list: {
    status: 'idle',
    key: null,
    filters: EMPTY_FILTERS,
    page: 1,
    items: [],
    hasNext: false,
    error: null,
    requestId: null,
    firstPageRequired: false,
  },
  detail: { orderId: null, status: 'idle', data: null, error: null, requestId: null },
  action: { orderId: null, kind: null, status: 'idle', error: null },
}

/** Reflete na linha já carregada o que o pedido devolvido informa. */
function updateLine(state: Draft<OrdersState>, order: OrderDetail) {
  const line = state.list.items.find((item) => item.id === order.id)
  if (!line) return
  Object.assign(line, {
    status: order.status,
    paymentStatus: order.paymentStatus,
    fulfillmentStatus: order.fulfillmentStatus,
    expiresAt: order.expiresAt,
  })
}

/** Confirmar e cancelar devolvem o pedido: substitui o dado e invalida leituras em voo. */
function applyOrder(state: Draft<OrdersState>, order: OrderDetail) {
  updateLine(state, order)
  if (state.detail.orderId !== order.id) return
  state.detail = {
    orderId: order.id,
    status: 'ready',
    data: order as Draft<OrderDetail>,
    error: null,
    requestId: null,
  }
}

export const ordersSlice = createSlice({
  name: 'orders',
  initialState: initialOrdersState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, (state) => {
        const listOpened = state.list.status !== 'idle' || state.list.firstPageRequired
        return {
          ...initialOrdersState,
          list: { ...initialOrdersState.list, firstPageRequired: listOpened },
        }
      })
      .addCase(sessionEnded, () => initialOrdersState)
      .addCase(loadOrders.pending, (state, action) => {
        const { filters, page } = action.meta.arg
        const key = orderListQueryString(filters, page)
        if (state.list.key !== key) state.list.items = []
        state.list = {
          ...state.list,
          status: 'loading',
          key,
          filters,
          page,
          error: null,
          requestId: action.meta.requestId,
          firstPageRequired: false,
        }
      })
      .addCase(loadOrders.fulfilled, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return
        state.list.status = 'ready'
        state.list.items = action.payload.items as Draft<OrderSummary>[]
        state.list.hasNext = action.payload.hasNext
      })
      .addCase(loadOrders.rejected, (state, action) => {
        if (state.list.requestId !== action.meta.requestId || action.meta.discarded) return
        state.list.status = 'failed'
        state.list.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(loadOrder.pending, (state, action) => {
        const { orderId } = action.meta.arg
        if (state.detail.orderId !== orderId) state.detail.data = null
        if (state.action.orderId !== orderId && state.action.status !== 'pending')
          state.action = initialOrdersState.action
        state.detail.orderId = orderId
        state.detail.status = 'loading'
        state.detail.error = null
        state.detail.requestId = action.meta.requestId
      })
      .addCase(loadOrder.fulfilled, (state, action) => {
        if (state.detail.requestId !== action.meta.requestId) return
        state.detail.status = 'ready'
        state.detail.data = action.payload as Draft<OrderDetail>
        updateLine(state, action.payload)
      })
      .addCase(loadOrder.rejected, (state, action) => {
        if (state.detail.requestId !== action.meta.requestId || action.meta.discarded) return
        state.detail.status = 'failed'
        state.detail.error = action.payload ?? { kind: 'unexpected' }
        if (action.payload?.kind === 'not_found') state.detail.data = null
      })
      .addCase(shipmentReceived, (state, action) => {
        const { orderId, shipment } = action.payload
        if (state.detail.orderId !== orderId || !state.detail.data) return
        state.detail.data.shipment = shipment as Draft<OrderDetail>['shipment']
      })

    const actions = [
      ['confirm', confirmOrder],
      ['cancel', cancelOrder],
      ['ship', shipOrder],
      ['event', appendShipmentEvent],
    ] as const
    for (const [kind, thunk] of actions) {
      builder
        .addCase(thunk.pending, (state, action) => {
          const { orderId } = action.meta.arg
          state.action = { orderId, kind, status: 'pending', error: null }
        })
        .addCase(thunk.fulfilled, (state, action) => {
          // Confirmar e cancelar devolvem o pedido; a expedição chega por `shipmentReceived`.
          if (kind === 'confirm' || kind === 'cancel')
            applyOrder(state, action.payload as OrderDetail)
          state.action = {
            orderId: action.meta.arg.orderId,
            kind,
            status: 'idle',
            error: null,
          }
        })
        .addCase(thunk.rejected, (state, action) => {
          // Descartado: a troca de loja ou o fim da sessão já zeraram o estado.
          if (action.meta.discarded || state.action.kind !== kind) return
          state.action.status = 'failed'
          state.action.error = action.payload ?? { kind: 'unexpected' }
        })
    }
  },
})
