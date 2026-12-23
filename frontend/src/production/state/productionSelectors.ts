import { createSelector } from '@reduxjs/toolkit'
import { selectActiveMembership } from '../../identity/state/selectors'
import type { IdentityRootState } from '../../identity/state/types'
import {
  canManageProduction,
  canReadOutputReport,
  canReadProduction,
} from '../domain/productionPermissions'
import type { OutputReportsState } from './outputReportsSlice'
import type { RecordKind } from '../domain/productionRecord'
import type { Loadable } from './loadable'
import type { ProductionOrdersState } from './productionOrdersSlice'
import { recordsKey, type ProductionRecordsState } from './productionRecordsSlice'

/** Parte do estado raiz que a produção conhece. */
export interface ProductionRootState extends IdentityRootState {
  productionOrders: ProductionOrdersState
  productionRecords: ProductionRecordsState
  outputReports: OutputReportsState
}

const permission = (
  check: (membership: NonNullable<ReturnType<typeof selectActiveMembership>>) => boolean,
) =>
  createSelector([selectActiveMembership], (membership) => (membership ? check(membership) : false))

/** Orientam a interface; a decisão final é do backend. */
export const selectCanReadProduction = permission(canReadProduction)
export const selectCanManageProduction = permission(canManageProduction)
export const selectCanReadOutputReport = permission(canReadOutputReport)

const IDLE = Object.freeze({ status: 'idle' as const })

/** Consulta ainda não feita: `idle`, sem valor. */
const entryOf = <T>(entries: Record<string, Loadable<T>>, key: string): Loadable<T> =>
  entries[key] ?? (IDLE as Loadable<T>)

export const selectGeneralOrders = (state: ProductionRootState) => state.productionOrders.general
export const selectVariantOrders = (state: ProductionRootState, variantId: string) =>
  entryOf(state.productionOrders.byVariant, variantId)
export const selectOrderEntry = (state: ProductionRootState, orderId: string) =>
  entryOf(state.productionOrders.orders, orderId)
export const selectAvailabilityEntry = (state: ProductionRootState, orderId: string) =>
  entryOf(state.productionOrders.availability, orderId)
export const selectUsageEntry = (state: ProductionRootState, orderId: string) =>
  entryOf(state.productionOrders.usage, orderId)
export const selectIsWriting = (state: ProductionRootState, orderId: string) =>
  state.productionOrders.writing[orderId] === true
export const selectRecordsEntry = (state: ProductionRootState, orderId: string, kind: RecordKind) =>
  entryOf(state.productionRecords.records, recordsKey(orderId, kind))
export const selectOutputsEntry = (state: ProductionRootState, orderId: string) =>
  entryOf(state.productionRecords.outputs, orderId)
export const selectOutputReport = (state: ProductionRootState) => state.outputReports.output
