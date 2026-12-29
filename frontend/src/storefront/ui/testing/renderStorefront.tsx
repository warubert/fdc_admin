// Apenas para testes: renderiza a vitrine com loja ativa e gateways falsos.
import { act, waitFor } from '@testing-library/react'
import type { ReactElement } from 'react'
import {
  buildIdentity,
  createFakeIdentityGateway,
  membership,
  ok,
} from '../../../identity/application/testing/fakeIdentityGateway'
import {
  createFakeContentGateway,
  type FakeContentGateway,
} from '../../../content/application/testing/fakeContentGateway'
import { login, selectTenant } from '../../../identity/application/thunks'
import { makeStore, type AppStore, type StoreDeps } from '../../../store/store'
import { renderWithStore } from '../../../test/renderWithStore'
import { loadStorefrontSettings } from '../../application/settingsThunks'
import {
  createFakeStorefrontGateway,
  type FakeStorefrontGateway,
} from '../../application/testing/fakeStorefrontGateway'

export const READ = ['storefront.content.read']
export const READ_MANAGE = ['storefront.content.read', 'storefront.content.manage']
/** Proprietário e administrador. */
export const ALL_STOREFRONT = [...READ_MANAGE, 'storefront.settings.manage']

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
export async function renderStorefront(
  ui: ReactElement,
  {
    permissions = READ_MANAGE,
    betaPermissions = permissions,
    storefrontGateway = createFakeStorefrontGateway(),
    contentGateway = createFakeContentGateway(),
    deps = {},
    loadSettings = false,
  }: {
    permissions?: string[]
    betaPermissions?: string[]
    storefrontGateway?: FakeStorefrontGateway
    contentGateway?: FakeContentGateway
    deps?: Partial<StoreDeps>
    /** Como o layout da vitrine: carrega o fuso da loja antes de renderizar. */
    loadSettings?: boolean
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
  const store = makeStore({ gateway, storefrontGateway, contentGateway, ...deps })
  await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha-de-teste' }))
  await waitFor(() => {
    if (store.getState().identity.identity === null) throw new Error('identidade pendente')
  })
  if (loadSettings) await store.dispatch(loadStorefrontSettings())
  const rendered = renderWithStore(ui, { store })
  return { ...rendered, gateway, storefrontGateway, contentGateway }
}

/** Troca para a Loja Beta pelo thunk, como o seletor de loja. */
export async function switchStore(store: AppStore) {
  await act(async () => {
    void store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
  })
}
