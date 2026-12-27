// Apenas para testes: renderiza telas de materiais com loja ativa e gateways falsos.
import { waitFor } from '@testing-library/react'
import type { ReactElement } from 'react'
import type { Mock } from 'vitest'
import {
  buildIdentity,
  createFakeIdentityGateway,
  membership,
  ok,
} from '../../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../../identity/application/thunks'
import type { Identity } from '../../../identity/domain/types'
import { UnsavedChangesProvider } from '../../../identity/ui/UnsavedChanges'
import {
  createFakeMaterialStockGateway,
  type FakeMaterialStockGateway,
} from '../../../materialStock/application/testing/fakeMaterialStockGateway'
import {
  createFakeObjectUrls,
  type FakeObjectUrls,
} from '../../../catalog/application/testing/fakeVariantPhotoGateway'
import {
  createFakePhotoGateways,
  type FakePhotoGateways,
} from '../../../media/application/testing/fakeEntityPhotoGateway'
import { makeStore, type AppStore } from '../../../store/store'
import { renderWithStore } from '../../../test/renderWithStore'
import {
  createFakeMaterialCategoryGateway,
  type FakeMaterialCategoryGateway,
} from '../../application/testing/fakeMaterialCategoryGateway'
import {
  createFakeMaterialGateway,
  type FakeMaterialGateway,
} from '../../application/testing/fakeMaterialGateway'

export const READ = ['materials.read']
export const READ_MANAGE = ['materials.read', 'materials.manage']

/**
 * Estado simulado de `next/navigation`. Cada arquivo de teste o cria com `vi.hoisted` e o liga
 * em `vi.mock('next/navigation', …)` (`useRouter`, `useSearchParams`, `useParams`,
 * `usePathname`).
 */
export interface MaterialsNavigation {
  router: { push: Mock; replace: Mock }
  params: URLSearchParams
  routeParams: Record<string, string>
  pathname: string
}

/** Limpa as chamadas e define o endereço (`query`) e o material aberto (`materialId`). */
export function resetNavigation(
  navigation: MaterialsNavigation,
  { query = '', materialId, path }: { query?: string; materialId?: string; path?: string } = {},
) {
  navigation.router.push.mockReset()
  navigation.router.replace.mockReset()
  navigation.params = new URLSearchParams(query)
  navigation.routeParams = materialId ? { materialId } : {}
  navigation.pathname = path ?? (materialId ? `/materiais/${materialId}` : '/materiais')
}

export function activeIdentity(permissions: string[] = READ_MANAGE): Identity {
  return buildIdentity({ activeTenantId: 'tenant-a', memberships: [membership({ permissions })] })
}

/** Sessão autenticada (login falso) com a identidade já carregada, antes de renderizar. */
export async function renderMaterials(
  ui: ReactElement,
  {
    permissions = READ_MANAGE,
    identity = activeIdentity(permissions),
    materialGateway = createFakeMaterialGateway(),
    materialCategoryGateway = createFakeMaterialCategoryGateway(),
    materialStockGateway = createFakeMaterialStockGateway(),
    photoGateways = createFakePhotoGateways(),
    objectUrls = createFakeObjectUrls(),
    newIdempotencyKey,
    beforeRender,
  }: {
    permissions?: string[]
    identity?: Identity
    materialGateway?: FakeMaterialGateway
    materialCategoryGateway?: FakeMaterialCategoryGateway
    materialStockGateway?: FakeMaterialStockGateway
    photoGateways?: FakePhotoGateways
    objectUrls?: FakeObjectUrls
    newIdempotencyKey?: () => string
    /** Ajusta o store depois do login e antes de renderizar (ex.: sinal de troca já emitido). */
    beforeRender?: (store: AppStore) => void
  } = {},
) {
  const gateway = createFakeIdentityGateway({ getIdentity: ok(identity) })
  const store = makeStore({
    gateway,
    materialGateway,
    materialCategoryGateway,
    materialStockGateway,
    photoGateways,
    objectUrls,
    ...(newIdempotencyKey ? { newIdempotencyKey } : {}),
  })
  await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha-de-teste' }))
  await waitFor(() => {
    if (store.getState().identity.identity === null) throw new Error('identidade pendente')
  })
  beforeRender?.(store)
  const rendered = renderWithStore(<UnsavedChangesProvider>{ui}</UnsavedChangesProvider>, {
    store,
  })
  return {
    ...rendered,
    gateway,
    materialGateway,
    materialCategoryGateway,
    materialStockGateway,
    photoGateways,
    objectUrls,
  }
}
