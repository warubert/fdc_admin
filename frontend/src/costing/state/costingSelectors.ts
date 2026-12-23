import { createSelector } from '@reduxjs/toolkit'
import { selectActiveMembership } from '../../identity/state/selectors'
import type { IdentityRootState } from '../../identity/state/types'
import {
  canManageCosting,
  canReadCostReports,
  canReadCosting,
  canSeeActualCost,
  canSeeVariantCost,
} from '../domain/costingPermissions'
import type { ActualCostsState, OrderCostEntry } from './actualCostsSlice'
import type { CostReportsState } from './costReportsSlice'
import type { Loadable } from './loadable'
import type { VariantCostsState } from './variantCostsSlice'
import type { OverheadRatesState } from './overheadRatesSlice'

/** Parte do estado raiz que o custeio conhece. */
export interface CostingRootState extends IdentityRootState {
  variantCosts: VariantCostsState
  overheadRates: OverheadRatesState
  actualCosts: ActualCostsState
  costReports: CostReportsState
}

const permission = (
  check: (membership: NonNullable<ReturnType<typeof selectActiveMembership>>) => boolean,
) =>
  createSelector([selectActiveMembership], (membership) => (membership ? check(membership) : false))

/** Orientam a interface; a decisão final é do backend. */
export const selectCanReadCosting = permission(canReadCosting)
export const selectCanManageCosting = permission(canManageCosting)
export const selectCanSeeVariantCost = permission(canSeeVariantCost)
export const selectCanSeeActualCost = permission(canSeeActualCost)
export const selectCanReadCostReports = permission(canReadCostReports)

const IDLE = Object.freeze({ status: 'idle' as const })

/** Consulta ainda não feita: `idle`, sem valor. */
const entryOf = <T>(entries: Record<string, Loadable<T>>, key: string): Loadable<T> =>
  entries[key] ?? (IDLE as Loadable<T>)

export const selectVariantCostEntry = (state: CostingRootState, variantId: string) =>
  entryOf(state.variantCosts.costs, variantId)

export const selectStandardHistoryEntry = (state: CostingRootState, variantId: string) =>
  entryOf(state.variantCosts.standardHistory, variantId)

export const selectStandardCostEntry = (state: CostingRootState, standardCostId: string) =>
  entryOf(state.variantCosts.standardCosts, standardCostId)

export const selectProductSummaryEntry = (state: CostingRootState, productId: string) =>
  entryOf(state.variantCosts.productSummaries, productId)

const NO_ORDER_COST: OrderCostEntry = Object.freeze({ actualCost: IDLE, variance: IDLE })

export const selectActualCostEntry = (state: CostingRootState, orderId: string) =>
  (state.actualCosts.byOrder[orderId] ?? NO_ORDER_COST).actualCost

export const selectVarianceEntry = (state: CostingRootState, orderId: string) =>
  (state.actualCosts.byOrder[orderId] ?? NO_ORDER_COST).variance

export const selectOrderCostReport = (state: CostingRootState) => state.costReports.orders
export const selectVariantCostReport = (state: CostingRootState) => state.costReports.variants
