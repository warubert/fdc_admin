// Apenas para testes: renderiza a tela de categorias com loja ativa e gateways falsos.
import { waitFor } from '@testing-library/react'
import type { ReactElement } from 'react'
import { vi } from 'vitest'
import {
  buildIdentity,
  createFakeIdentityGateway,
  membership,
  ok,
} from '../../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../../identity/application/thunks'
import type { Identity } from '../../../identity/domain/types'
import { UnsavedChangesProvider } from '../../../identity/ui/UnsavedChanges'
import { makeStore } from '../../../store/store'
import { renderWithStore } from '../../../test/renderWithStore'
import {
  createFakeCategoryGateway,
  type FakeCategoryGateway,
} from '../../application/testing/fakeCategoryGateway'
import { CategoriesScreen } from '../CategoriesScreen'

export const READ = ['catalog.products.read']
export const READ_WRITE = ['catalog.products.read', 'catalog.products.write']

/** Estado simulado de `next/navigation`; cada arquivo de teste chama `vi.mock` com ele. */
export function createNavigation() {
  return {
    router: { push: vi.fn(), replace: vi.fn() },
    params: new URLSearchParams(),
  }
}
export type Navigation = ReturnType<typeof createNavigation>

export function resetNavigation(navigation: Navigation, query = '') {
  navigation.router.push.mockReset()
  navigation.router.replace.mockReset()
  navigation.params = new URLSearchParams(query)
}

export function activeIdentity(permissions: string[] = READ_WRITE): Identity {
  return buildIdentity({ activeTenantId: 'tenant-a', memberships: [membership({ permissions })] })
}

/** Sessão autenticada (login falso) com a identidade já carregada, antes de renderizar. */
export async function renderCategories({
  permissions = READ_WRITE,
  identity = activeIdentity(permissions),
  categoryGateway = createFakeCategoryGateway(),
  ui = <CategoriesScreen />,
}: {
  permissions?: string[]
  identity?: Identity
  categoryGateway?: FakeCategoryGateway
  ui?: ReactElement
} = {}) {
  const gateway = createFakeIdentityGateway({ getIdentity: ok(identity) })
  const store = makeStore({ gateway, categoryGateway })
  await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha-de-teste' }))
  await waitFor(() => {
    if (store.getState().identity.identity === null) throw new Error('identidade pendente')
  })
  const rendered = renderWithStore(<UnsavedChangesProvider>{ui}</UnsavedChangesProvider>, {
    store,
  })
  return { ...rendered, gateway, categoryGateway }
}
