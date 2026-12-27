// Apenas para testes: sessão com duas lojas, dentro do shell, para a troca de loja.
import { createFakeVariantCostGateway } from '../../application/testing/fakeVariantCostGateway'
import {
  createFakeObjectUrls,
  createFakeVariantPhotoGateway,
} from '../../application/testing/fakeVariantPhotoGateway'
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
import {
  createFakeStockGateway,
  type FakeStockGateway,
} from '../../../inventory/application/testing/fakeStockGateway'
import { sequentialKeys } from '../../../identity/application/testing/recordingStore'
import { renderWithStore } from '../../../test/renderWithStore'
import {
  createFakeProductGateway,
  type FakeProductGateway,
} from '../../application/testing/fakeProductGateway'
import {
  createFakeVariantGateway,
  type FakeVariantGateway,
} from '../../application/testing/fakeVariantGateway'
import { READ_WRITE } from './renderProducts'

/** `betaPermissions`: permissões na Loja Beta; por padrão, as mesmas da Loja A. */
export function twoStores(
  activeTenantId: string,
  permissions: string[] = READ_WRITE,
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
    productGateway = createFakeProductGateway(),
    variantGateway = createFakeVariantGateway(),
    stockGateway = createFakeStockGateway(),
    permissions = READ_WRITE,
    betaPermissions = permissions,
  }: {
    productGateway?: FakeProductGateway
    variantGateway?: FakeVariantGateway
    stockGateway?: FakeStockGateway
    permissions?: string[]
    betaPermissions?: string[]
  } = {},
) {
  const gateway = createFakeIdentityGateway({
    getIdentity: ok(twoStores('tenant-a', permissions, betaPermissions)),
  })
  gateway.respond('selectTenant', (tenantId) =>
    ok(twoStores(tenantId, permissions, betaPermissions)),
  )
  const rendered = renderWithStore(
    <UnsavedChangesProvider>
      <SessionGate>
        <AdminShell>{ui}</AdminShell>
      </SessionGate>
    </UnsavedChangesProvider>,
    {
      deps: {
        gateway,
        productGateway,
        variantGateway,
        stockGateway,
        variantCostGateway: createFakeVariantCostGateway(),
        variantPhotoGateway: createFakeVariantPhotoGateway(),
        objectUrls: createFakeObjectUrls(),
        newIdempotencyKey: sequentialKeys(),
      },
    },
  )
  await act(() => rendered.store.dispatch(login({ email: 'a@b.c', password: 'x' })))
  return { ...rendered, gateway, productGateway, variantGateway, stockGateway }
}

export async function switchToBeta(user: UserEvent) {
  await user.click(screen.getByRole('button', { name: /Trocar de loja/ }))
  await user.click(screen.getByRole('button', { name: /Loja Beta/ }))
}
