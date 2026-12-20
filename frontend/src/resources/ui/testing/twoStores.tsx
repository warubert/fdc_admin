// Apenas para testes: sessão com duas lojas, dentro do shell, para a troca de loja.
import { act, screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import type { ReactElement } from 'react'
import {
  buildIdentity,
  createFakeIdentityGateway,
  membership,
  ok,
} from '../../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../../identity/application/thunks'
import type { Identity } from '../../../identity/domain/types'
import { AdminShell } from '../../../identity/ui/AdminShell'
import { SessionGate } from '../../../identity/ui/SessionGate'
import { UnsavedChangesProvider } from '../../../identity/ui/UnsavedChanges'
import { renderWithStore } from '../../../test/renderWithStore'
import {
  createFakeEmployeeGateway,
  createFakeJobFunctionGateway,
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  NOW,
} from '../../application/testing/fakeResourceGateways'
import { ALL, type ResourceGateways } from './renderResources'

/** `betaPermissions`: permissões na Loja Beta; por padrão, as mesmas da Loja A. */
export function twoStores(
  activeTenantId: string,
  permissions: string[] = ALL,
  betaPermissions: string[] = permissions,
): Identity {
  return buildIdentity({
    activeTenantId,
    memberships: [
      membership({ permissions }),
      membership({
        tenantId: 'tenant-b',
        name: 'Loja Beta',
        slug: 'loja-beta',
        isOwner: false,
        role: 'catalog_manager',
        permissions: betaPermissions,
      }),
    ],
  })
}

/** Renderiza `ui` no shell com a loja A ativa; a troca leva à Loja Beta. */
export async function renderWithTwoStores(
  ui: ReactElement,
  {
    workCenterGateway = createFakeWorkCenterGateway(),
    machineGateway = createFakeMachineGateway(),
    jobFunctionGateway = createFakeJobFunctionGateway(),
    employeeGateway = createFakeEmployeeGateway(),
    permissions = ALL,
    betaPermissions = permissions,
  }: ResourceGateways & { permissions?: string[]; betaPermissions?: string[] } = {},
) {
  const gateway = createFakeIdentityGateway({
    getIdentity: ok(twoStores('tenant-a', permissions, betaPermissions)),
  })
  gateway.respond('selectTenant', (tenantId) =>
    ok(twoStores(tenantId, permissions, betaPermissions)),
  )
  let keyCount = 0
  const rendered = renderWithStore(
    <UnsavedChangesProvider>
      <SessionGate>
        <AdminShell>{ui}</AdminShell>
      </SessionGate>
    </UnsavedChangesProvider>,
    {
      deps: {
        gateway,
        clock: { now: () => NOW },
        workCenterGateway,
        machineGateway,
        jobFunctionGateway,
        employeeGateway,
        newIdempotencyKey: () => `chave-${(keyCount += 1)}`,
      },
    },
  )
  await act(() => rendered.store.dispatch(login({ email: 'a@b.c', password: 'x' })))
  return {
    ...rendered,
    gateway,
    workCenterGateway,
    machineGateway,
    jobFunctionGateway,
    employeeGateway,
  }
}

export async function switchToBeta(user: UserEvent) {
  await user.click(screen.getByRole('button', { name: /Trocar de loja/ }))
  await user.click(screen.getByRole('button', { name: /Loja Beta/ }))
}
