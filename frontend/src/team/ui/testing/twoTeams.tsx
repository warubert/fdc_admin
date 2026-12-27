// Apenas para testes: sessão com duas lojas, dentro do shell, para a troca de loja.
import { act, screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import {
  buildIdentity,
  createFakeIdentityGateway,
  membership,
  ok,
} from '../../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../../identity/application/thunks'
import { AdminShell } from '../../../identity/ui/AdminShell'
import { SessionGate } from '../../../identity/ui/SessionGate'
import { UnsavedChangesProvider } from '../../../identity/ui/UnsavedChanges'
import { renderWithStore } from '../../../test/renderWithStore'
import type { FakeTeamGateway } from '../../application/testing/fakeTeamGateway'
import { TeamScreen } from '../TeamScreen'
import { READ_MANAGE } from './renderTeam'

function twoStores(activeTenantId: string, betaPermissions: string[]) {
  return buildIdentity({
    activeTenantId,
    memberships: [
      membership({ permissions: READ_MANAGE }),
      membership({
        tenantId: 'tenant-b',
        name: 'Loja Beta',
        slug: 'loja-beta',
        permissions: betaPermissions,
      }),
    ],
  })
}

/** Renderiza a equipe no shell com a Loja Alfa ativa; a troca leva à Loja Beta. */
export async function renderTeamWithTwoStores(
  teamGateway: FakeTeamGateway,
  betaPermissions: string[] = READ_MANAGE,
) {
  const gateway = createFakeIdentityGateway({
    getIdentity: ok(twoStores('tenant-a', betaPermissions)),
  })
  // Como o servidor, a identidade passa a refletir a loja escolhida (o 403 a recarrega).
  gateway.respond('selectTenant', (tenantId) => {
    gateway.respond('getIdentity', ok(twoStores(tenantId, betaPermissions)))
    return ok(twoStores(tenantId, betaPermissions))
  })
  const rendered = renderWithStore(
    <UnsavedChangesProvider>
      <SessionGate>
        <AdminShell>
          <TeamScreen />
        </AdminShell>
      </SessionGate>
    </UnsavedChangesProvider>,
    { deps: { gateway, teamGateway } },
  )
  await act(() => rendered.store.dispatch(login({ email: 'a@b.c', password: 'x' })))
  return { ...rendered, gateway }
}

export async function switchToBeta(user: UserEvent) {
  await user.click(screen.getByRole('button', { name: /Trocar de loja/ }))
  await user.click(screen.getByRole('button', { name: /Loja Beta/ }))
}
