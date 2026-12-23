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
import { createFakeMaterialGateway } from '../../../materials/application/testing/fakeMaterialGateway'
import {
  createFakeEmployeeGateway,
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  NOW,
} from '../../../resources/application/testing/fakeResourceGateways'
import { renderWithStore } from '../../../test/renderWithStore'
import { createFakeActualCostGateway } from '../../../costing/application/testing/fakeActualCostGateway'
import { createFakeOutputReportGateway } from '../../application/testing/fakeOutputReportGateway'
import { createFakeProductionGateway } from '../../application/testing/fakeProductionGateway'
import {
  ALL,
  defaultProductGateway,
  defaultVariantGateway,
  type ProductionGateways,
} from './renderProduction'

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
    productionGateway = createFakeProductionGateway(),
    outputReportGateway = createFakeOutputReportGateway(),
    actualCostGateway = createFakeActualCostGateway(),
    materialGateway = createFakeMaterialGateway(),
    workCenterGateway = createFakeWorkCenterGateway(),
    machineGateway = createFakeMachineGateway(),
    employeeGateway = createFakeEmployeeGateway(),
    productGateway = defaultProductGateway(),
    variantGateway = defaultVariantGateway(),
    permissions = ALL,
    betaPermissions = permissions,
  }: ProductionGateways & { permissions?: string[]; betaPermissions?: string[] } = {},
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
        productionGateway,
        outputReportGateway,
        actualCostGateway,
        materialGateway,
        workCenterGateway,
        machineGateway,
        employeeGateway,
        productGateway,
        variantGateway,
        newIdempotencyKey: () => `chave-${(keyCount += 1)}`,
      },
    },
  )
  await act(() => rendered.store.dispatch(login({ email: 'a@b.c', password: 'x' })))
  return {
    ...rendered,
    gateway,
    productionGateway,
    outputReportGateway,
    actualCostGateway,
    materialGateway,
    workCenterGateway,
    machineGateway,
    employeeGateway,
    productGateway,
    variantGateway,
  }
}

export async function switchToBeta(user: UserEvent) {
  await user.click(screen.getByRole('button', { name: /Trocar de loja/ }))
  await user.click(screen.getByRole('button', { name: /Loja Beta/ }))
}
