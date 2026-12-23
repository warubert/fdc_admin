import { createSelector } from '@reduxjs/toolkit'
import { selectActiveMembership } from '../../identity/state/selectors'
import type { IdentityRootState } from '../../identity/state/types'
import type { ValuationItemKind } from '../domain/valuation'
import { canReadValuation, canWriteValuation } from '../domain/valuationPermissions'
import { itemKey, type Loadable, type ValuationsState } from './valuationsSlice'

/** Parte do estado raiz que a valorização conhece. */
export interface ValuationRootState extends IdentityRootState {
  valuations: ValuationsState
}

const permission = (
  check: (membership: NonNullable<ReturnType<typeof selectActiveMembership>>) => boolean,
) =>
  createSelector([selectActiveMembership], (membership) => (membership ? check(membership) : false))

/** Orientam a interface; a decisão final é do backend. */
export const selectCanReadItemValuation = permission(canReadValuation)
export const selectCanWriteItemValuation = permission(canWriteValuation)

// Referência única para "ainda não consultado": evita novo render a cada seleção.
const IDLE = { status: 'idle' } as const

export const selectItemValuation = (
  state: ValuationRootState,
  kind: ValuationItemKind,
  itemId: string,
) => state.valuations.items[itemKey(kind, itemId)] ?? IDLE

export const selectItemEntries = (
  state: ValuationRootState,
  kind: ValuationItemKind,
  itemId: string,
) => state.valuations.entries[itemKey(kind, itemId)] ?? IDLE

export const selectTenantTotals = (state: ValuationRootState) => state.valuations.tenant
export const selectMaterialList = (state: ValuationRootState) => state.valuations.materialList

export type { Loadable }
