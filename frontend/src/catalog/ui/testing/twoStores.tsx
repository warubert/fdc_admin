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
import {
  createFakePriceGateway,
  type FakePriceGateway,
} from '../../../pricing/application/testing/fakePriceGateway'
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

export function twoStores(activeTenantId: string): Identity {
  return buildIdentity({
    activeTenantId,
    memberships: [
      membership({ permissions: READ_WRITE }),
      membership({
        tenantId: 'tenant-b',
        name: 'Loja Beta',
        slug: 'loja-beta',
        isOwner: false,
        role: 'catalog_manager',
        permissions: READ_WRITE,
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
    priceGateway = createFakePriceGateway(),
  }: {
    productGateway?: FakeProductGateway
    variantGateway?: FakeVariantGateway
    priceGateway?: FakePriceGateway
  } = {},
) {
  const gateway = createFakeIdentityGateway({ getIdentity: ok(twoStores('tenant-a')) })
  gateway.respond('selectTenant', (tenantId) => ok(twoStores(tenantId)))
  const rendered = renderWithStore(
    <UnsavedChangesProvider>
      <SessionGate>
        <AdminShell>{ui}</AdminShell>
      </SessionGate>
    </UnsavedChangesProvider>,
    { deps: { gateway, productGateway, variantGateway, priceGateway } },
  )
  await act(() => rendered.store.dispatch(login({ email: 'a@b.c', password: 'x' })))
  return { ...rendered, gateway, productGateway, variantGateway, priceGateway }
}

export async function switchToBeta(user: UserEvent) {
  await user.click(screen.getByRole('button', { name: /Trocar de loja/ }))
  await user.click(screen.getByRole('button', { name: /Loja Beta/ }))
}
