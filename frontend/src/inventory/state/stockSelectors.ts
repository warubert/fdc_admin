import { createSelector } from '@reduxjs/toolkit'
import { hasPermission } from '../../identity/domain/identity'
import { selectActiveMembership } from '../../identity/state/selectors'
import type { IdentityRootState } from '../../identity/state/types'
import type { StockEntry, StockState } from './stockSlice'

/** Parte do estado raiz que o estoque conhece. */
export interface StockRootState extends IdentityRootState {
  stock: StockState
}

export const STOCK_READ = 'inventory.stock.read'
export const STOCK_ADJUST = 'inventory.stock.adjust'
export const COSTS_READ = 'inventory.costs.read'

/** Orientam a interface; a decisão final é do backend. */
export const selectCanReadStock = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, STOCK_READ) : false,
)

export const selectCanAdjustStock = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, STOCK_ADJUST) : false,
)

/** O custo unitário exige as duas permissões (contrato de estoque, ADR-018). */
export const selectCanSendUnitCost = createSelector([selectActiveMembership], (membership) =>
  membership
    ? hasPermission(membership, COSTS_READ) && hasPermission(membership, STOCK_ADJUST)
    : false,
)

export const selectStockEntries = (state: StockRootState) => state.stock.balances

/** `undefined` = ainda não pedido (exibido como carregando). */
export const selectStockEntry = (
  state: StockRootState,
  variantId: string,
): StockEntry | undefined => state.stock.balances[variantId]

export const selectStockMovements = (state: StockRootState) => state.stock.movements
