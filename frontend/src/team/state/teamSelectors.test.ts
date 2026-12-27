import { describe, expect, it } from 'vitest'
import { buildIdentity, membership } from '../../identity/application/testing/fakeIdentityGateway'
import { makeStore } from '../../store/store'
import {
  selectCanManageTeam,
  selectCanReadTeam,
  selectCurrentUserId,
  selectTeamList,
  type TeamRootState,
} from './teamSelectors'

function stateWith(permissions: string[] | null): TeamRootState {
  const state = makeStore().getState()
  if (!permissions) return state
  return {
    ...state,
    identity: {
      ...state.identity,
      identity: buildIdentity({
        activeTenantId: 'tenant-a',
        memberships: [membership({ permissions })],
      }),
    },
  }
}

describe('selectors da equipe', () => {
  it('derivam as permissões da loja ativa', () => {
    expect(selectCanReadTeam(stateWith(['team.read']))).toBe(true)
    expect(selectCanManageTeam(stateWith(['team.read']))).toBe(false)
    expect(selectCanManageTeam(stateWith(['team.manage']))).toBe(true)
    expect(selectCanReadTeam(stateWith(null))).toBe(false)
    expect(selectCanManageTeam(stateWith(null))).toBe(false)
  })

  it('dão o id do usuário logado ou null', () => {
    expect(selectCurrentUserId(stateWith([]))).toBe('user-1')
    expect(selectCurrentUserId(stateWith(null))).toBeNull()
  })

  it('dão o sub-estado da lista', () => {
    const state = stateWith([])
    expect(selectTeamList(state)).toBe(state.team.list)
  })
})
