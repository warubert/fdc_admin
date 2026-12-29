import { createSelector } from '@reduxjs/toolkit'
import { hasPermission } from '../../identity/domain/identity'
import { selectActiveMembership } from '../../identity/state/selectors'
import type { IdentityRootState } from '../../identity/state/types'
import type { OrdersState } from './ordersSlice'

/** Parte do estado raiz que os pedidos conhecem. */
export interface OrdersRootState extends IdentityRootState {
  orders: OrdersState
}

/** Orienta a interface; a decisão final é do backend. */
export const selectCanReadOrders = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, 'sales.orders.read') : false,
)

export const selectCanManageOrders = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, 'sales.orders.manage') : false,
)

export const selectOrderList = (state: OrdersRootState) => state.orders.list

/** Detalhe do pedido pedido; `null` se o guardado é de outro. */
export const selectOrderDetail = (state: OrdersRootState, orderId: string) =>
  state.orders.detail.orderId === orderId ? state.orders.detail : null

export const selectOrderAction = (state: OrdersRootState) => state.orders.action
