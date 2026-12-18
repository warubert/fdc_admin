import { createSelector } from '@reduxjs/toolkit'
import { hasPermission } from '../../identity/domain/identity'
import { selectActiveMembership } from '../../identity/state/selectors'
import type { IdentityRootState } from '../../identity/state/types'
import type { Loadable, MaterialStockState, MovementsState } from './materialStockSlice'
import type { MaterialAvailability, MaterialBalance } from '../domain/materialStock'

/** Parte do estado raiz que o estoque de materiais conhece. */
export interface MaterialStockRootState extends IdentityRootState {
  materialStock: MaterialStockState
}

export const STOCK_READ = 'inventory.stock.read'
export const STOCK_ADJUST = 'inventory.stock.adjust'
export const COSTS_READ = 'inventory.costs.read'

/** Orientam a interface; a decisão final é do backend (Princípio I). */
export const selectCanReadMaterialStock = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, STOCK_READ) : false,
)

export const selectCanAdjustMaterialStock = createSelector(
  [selectActiveMembership],
  (membership) => (membership ? hasPermission(membership, STOCK_ADJUST) : false),
)

/** O custo unitário exige as duas permissões (contrato de estoque, ADR-018). */
export const selectCanSendMaterialUnitCost = createSelector(
  [selectActiveMembership],
  (membership) =>
    membership
      ? hasPermission(membership, COSTS_READ) && hasPermission(membership, STOCK_ADJUST)
      : false,
)

const EMPTY_BALANCE: Loadable<MaterialBalance> = {
  status: 'idle',
  data: null,
  error: null,
  requestId: null,
}
const EMPTY_AVAILABILITY: Loadable<MaterialAvailability> = {
  status: 'idle',
  data: null,
  error: null,
  requestId: null,
}
const EMPTY_MOVEMENTS: MovementsState = {
  page: 1,
  status: 'idle',
  items: [],
  hasNext: false,
  error: null,
  requestId: null,
}

// Os dados são do material aberto; para outro material o resultado é vazio (nunca o do anterior).
export const selectMaterialBalance = (
  state: MaterialStockRootState,
  materialId: string,
): Loadable<MaterialBalance> =>
  state.materialStock.materialId === materialId ? state.materialStock.balance : EMPTY_BALANCE

export const selectMaterialMovements = (
  state: MaterialStockRootState,
  materialId: string,
): MovementsState =>
  state.materialStock.materialId === materialId ? state.materialStock.movements : EMPTY_MOVEMENTS

export const selectMaterialAvailability = (
  state: MaterialStockRootState,
  materialId: string,
): Loadable<MaterialAvailability> =>
  state.materialStock.materialId === materialId
    ? state.materialStock.availability
    : EMPTY_AVAILABILITY
