// Apenas para testes: renderiza o frete com loja ativa e gateways falsos.
import { act, waitFor } from '@testing-library/react'
import type { ReactElement } from 'react'
import {
  buildIdentity,
  createFakeIdentityGateway,
  membership,
  ok,
} from '../../../identity/application/testing/fakeIdentityGateway'
import { login, selectTenant } from '../../../identity/application/thunks'
import { UnsavedChangesProvider } from '../../../identity/ui/UnsavedChanges'
import { makeStore, type AppStore } from '../../../store/store'
import { renderWithStore } from '../../../test/renderWithStore'
import {
  createFakeShippingGateway,
  type FakeShippingGateway,
} from '../../application/testing/fakeShippingGateway'
import { DiscardProbe } from './DiscardProbe'

export const READ = ['shipping.read']
export const READ_MANAGE = ['shipping.read', 'shipping.manage']

/** Loja Alfa ativa e Loja Beta disponível para a troca. */
function identity(activeTenantId: string, permissions: string[], betaPermissions: string[]) {
  return buildIdentity({
    activeTenantId,
    memberships: [
      membership({ permissions }),
      membership({
        tenantId: 'tenant-b',
        name: 'Loja Beta',
        slug: 'loja-beta',
        permissions: betaPermissions,
      }),
    ],
  })
}

/** Sessão autenticada (login falso) com a identidade já carregada, antes de renderizar. */
export async function renderShipping(
  ui: ReactElement,
  {
    permissions = READ_MANAGE,
    betaPermissions = permissions,
    shippingGateway = createFakeShippingGateway(),
    onDiscardAnswer = () => {},
  }: {
    permissions?: string[]
    betaPermissions?: string[]
    shippingGateway?: FakeShippingGateway
    onDiscardAnswer?: (discard: boolean) => void
  } = {},
) {
  const gateway = createFakeIdentityGateway({
    getIdentity: ok(identity('tenant-a', permissions, betaPermissions)),
  })
  // Como o servidor, a identidade passa a refletir a loja escolhida (o 403 a recarrega).
  gateway.respond('selectTenant', (tenantId) => {
    gateway.respond('getIdentity', ok(identity(tenantId, permissions, betaPermissions)))
    return ok(identity(tenantId, permissions, betaPermissions))
  })
  const store = makeStore({ gateway, shippingGateway })
  await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha-de-teste' }))
  await waitFor(() => {
    if (store.getState().identity.identity === null) throw new Error('identidade pendente')
  })
  const rendered = renderWithStore(
    <UnsavedChangesProvider>
      {ui}
      <DiscardProbe onAnswer={onDiscardAnswer} />
    </UnsavedChangesProvider>,
    { store },
  )
  return { ...rendered, gateway, shippingGateway }
}

/** Troca para a Loja Beta pelo thunk, como o seletor de loja. */
export async function switchStore(store: AppStore) {
  await act(async () => {
    void store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
  })
}
