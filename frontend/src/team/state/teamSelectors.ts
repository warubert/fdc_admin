import { createSelector } from '@reduxjs/toolkit'
import { hasPermission } from '../../identity/domain/identity'
import { selectActiveMembership, selectIdentity } from '../../identity/state/selectors'
import type { IdentityRootState } from '../../identity/state/types'
import type { TeamState } from './teamSlice'

/** Parte do estado raiz que a equipe conhece. */
export interface TeamRootState extends IdentityRootState {
  team: TeamState
}

const TEAM_READ = 'team.read'
const TEAM_MANAGE = 'team.manage'

export const selectTeamList = (state: TeamRootState) => state.team.list

/** Orienta a interface; a decisão final é do backend. */
export const selectCanReadTeam = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, TEAM_READ) : false,
)

export const selectCanManageTeam = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, TEAM_MANAGE) : false,
)

export const selectCurrentUserId = createSelector(
  [selectIdentity],
  (identity) => identity?.user.id ?? null,
)
