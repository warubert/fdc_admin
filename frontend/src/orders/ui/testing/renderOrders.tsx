// Apenas para testes: renderiza os pedidos com loja ativa e gateways falsos.
import { act, waitFor } from '@testing-library/react'
import type { ReactElement } from 'react'
import {
  buildIdentity,
  createFakeIdentityGateway,
  membership,
  ok,
} from '../../../identity/application/testing/fakeIdentityGateway'
import { sequentialKeys } from '../../../identity/application/testing/recordingStore'
import { login, selectTenant } from '../../../identity/application/thunks'
import { UnsavedChangesProvider } from '../../../identity/ui/UnsavedChanges'
import { createFakeNotificationsGateway } from '../../../notifications/application/testing/fakeNotificationsGateway'
import { makeStore, type AppStore } from '../../../store/store'
import { renderWithStore } from '../../../test/renderWithStore'
import {
  createFakeOrdersGateway,
  type FakeOrdersGateway,
} from '../../application/testing/fakeOrdersGateway'

export const READ = ['sales.orders.read']
export const READ_MANAGE = ['sales.orders.read', 'sales.orders.manage']

/** 29/12/2026 12:00 no fuso da loja. */
export const NOW = Date.UTC(2026, 11, 29, 15, 0, 0)

/** Loja Alfa ativa e Loja Beta disponível para a troca. */
function identity(activeTenantId: string, permissions: string[]) {
  return buildIdentity({
    activeTenantId,
    memberships: [
      membership({ permissions }),
      membership({ tenantId: 'tenant-b', name: 'Loja Beta', slug: 'loja-beta', permissions }),
    ],
  })
}

export async function renderOrders(
  ui: ReactElement,
  {
    permissions = READ_MANAGE,
    ordersGateway = createFakeOrdersGateway(),
    // A contagem do `429` compara com `Date.now()`: esses testes usam o relógio real.
    clock = { now: () => NOW },
  }: {
    permissions?: string[]
    ordersGateway?: FakeOrdersGateway
    clock?: { now: () => number }
  } = {},
) {
  const gateway = createFakeIdentityGateway({
    getIdentity: ok(identity('tenant-a', permissions)),
  })
  gateway.respond('selectTenant', (tenantId) => {
    gateway.respond('getIdentity', ok(identity(tenantId, permissions)))
    return ok(identity(tenantId, permissions))
  })
  const store = makeStore({
    gateway,
    ordersGateway,
    notificationsGateway: createFakeNotificationsGateway(),
    clock,
    newIdempotencyKey: sequentialKeys(),
  })
  await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha-de-teste' }))
  await waitFor(() => {
    if (store.getState().identity.identity === null) throw new Error('identidade pendente')
  })
  const rendered = renderWithStore(<UnsavedChangesProvider>{ui}</UnsavedChangesProvider>, {
    store,
  })
  return { ...rendered, gateway, ordersGateway }
}

/** Troca para a Loja Beta pelo thunk, como o seletor de loja. */
export async function switchStore(store: AppStore) {
  await act(async () => {
    await store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
  })
}
