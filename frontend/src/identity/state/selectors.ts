import { createSelector } from '@reduxjs/toolkit'
import { activeMembership, resolveTenantEntry } from '../domain/identity'
import { navigationAreas } from '../domain/navigation'
import type { IdentityRootState } from './types'

type State = IdentityRootState

// Sessão
export const selectSessionStatus = (state: State) => state.session.status
export const selectIsAuthenticated = (state: State) => state.session.status === 'authenticated'
export const selectSessionExpiresAt = (state: State) => state.session.expiresAt
export const selectEndReason = (state: State) => state.session.endReason
export const selectLoginError = (state: State) => state.session.loginError
export const selectRateLimitedUntil = (state: State) => state.session.rateLimitedUntil

// Identidade
export const selectIdentity = (state: State) => state.identity.identity
export const selectIdentityStatus = (state: State) => state.identity.status
export const selectIsRefreshingIdentity = (state: State) => state.identity.refreshing
export const selectAutoSelectAttempted = (state: State) => state.identity.autoSelectAttempted
export const selectTenantSwitchStatus = (state: State) => state.identity.tenantSwitch.status
export const selectIsSwitchingTenant = (state: State) =>
  state.identity.tenantSwitch.status === 'switching'
export const selectTenantContextVersion = (state: State) => state.identity.tenantContextVersion
export const selectTenantSwitchError = (state: State) => state.identity.tenantSwitch.error

export const selectActiveMembership = createSelector([selectIdentity], (identity) =>
  identity ? activeMembership(identity) : null,
)

export const selectTenantEntry = createSelector([selectIdentity], (identity) =>
  identity ? resolveTenantEntry(identity) : null,
)

export const selectNavigationAreas = createSelector([selectActiveMembership], (membership) =>
  membership ? navigationAreas(membership) : [],
)

/** Situação da restauração da sessão pelo cookie de refresh ao carregar a página. */
export const selectRestoreStatus = (state: IdentityRootState) => state.session.restore
