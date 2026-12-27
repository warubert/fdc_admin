// Apenas para testes: renderiza a tela de equipe com loja ativa e gateways falsos.
import { waitFor } from '@testing-library/react'
import type { ReactElement } from 'react'
import {
  buildIdentity,
  createFakeIdentityGateway,
  membership,
  ok,
} from '../../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../../identity/application/thunks'
import type { Identity } from '../../../identity/domain/types'
import { makeStore } from '../../../store/store'
import { renderWithStore } from '../../../test/renderWithStore'
import {
  createFakeTeamGateway,
  member,
  okResult,
  type FakeTeamGateway,
} from '../../application/testing/fakeTeamGateway'
import { TeamScreen } from '../TeamScreen'

export const READ = ['team.read']
export const READ_MANAGE = ['team.read', 'team.manage']

export const OWNER = member({
  userId: 'user-1',
  email: 'dona@example.test',
  isOwner: true,
  role: 'owner',
  permissions: ['team.read', 'team.manage', 'reports.read'],
})
export const CATALOG = member({ userId: 'user-2', email: 'catalogo@example.test' })
export const AUDITOR = member({
  userId: 'user-3',
  email: 'auditora@example.test',
  role: 'auditor',
  permissions: ['audit.read'],
})
export const TEAM = [OWNER, CATALOG, AUDITOR]

export function activeIdentity(permissions: string[] = READ_MANAGE): Identity {
  return buildIdentity({ activeTenantId: 'tenant-a', memberships: [membership({ permissions })] })
}

export const teamGatewayWith = (members = TEAM) =>
  createFakeTeamGateway({ list: okResult(members) })

/** Sessão autenticada (login falso) com a identidade já carregada, antes de renderizar. */
export async function renderTeam({
  permissions = READ_MANAGE,
  identity = activeIdentity(permissions),
  teamGateway = teamGatewayWith(),
  ui = <TeamScreen />,
}: {
  permissions?: string[]
  identity?: Identity
  teamGateway?: FakeTeamGateway
  ui?: ReactElement
} = {}) {
  const gateway = createFakeIdentityGateway({ getIdentity: ok(identity) })
  const store = makeStore({ gateway, teamGateway })
  await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha-de-teste' }))
  await waitFor(() => {
    if (store.getState().identity.identity === null) throw new Error('identidade pendente')
  })
  const rendered = renderWithStore(ui, { store })
  return { ...rendered, gateway, teamGateway }
}
