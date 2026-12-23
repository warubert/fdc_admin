// Apenas para testes: renderiza telas de produtos com loja ativa e gateways falsos.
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
  createFakeStockGateway,
  type FakeStockGateway,
} from '../../../inventory/application/testing/fakeStockGateway'
import { sequentialKeys } from '../../../identity/application/testing/recordingStore'
import {
  createFakePriceGateway,
  type FakePriceGateway,
} from '../../../pricing/application/testing/fakePriceGateway'
import { createFakeValuationGateway } from '../../../valuation/application/testing/fakeValuationGateway'
import { createFakeVariantCostGateway } from '../../../costing/application/testing/fakeVariantCostGateway'
import { createFakeOverheadRateGateway } from '../../../costing/application/testing/fakeOverheadRateGateway'
import { makeStore } from '../../../store/store'
import { renderWithStore } from '../../../test/renderWithStore'
import {
  createFakeCategoryGateway,
  type FakeCategoryGateway,
} from '../../application/testing/fakeCategoryGateway'
import {
  createFakeProductGateway,
  type FakeProductGateway,
} from '../../application/testing/fakeProductGateway'
import {
  createFakeVariantGateway,
  type FakeVariantGateway,
} from '../../application/testing/fakeVariantGateway'

export const READ = ['catalog.products.read']
export const READ_WRITE = ['catalog.products.read', 'catalog.products.write']

/**
 * Estado simulado de `next/navigation`. Cada arquivo de teste o cria com `vi.hoisted` e o liga
 * em `vi.mock('next/navigation', …)` (`useRouter`, `useSearchParams`, `useParams`,
 * `usePathname`).
 */
export interface ProductsNavigation {
  router: { push: Mock; replace: Mock }
  params: URLSearchParams
  routeParams: Record<string, string>
  pathname: string
}

/** Limpa as chamadas e define o endereço (`query`) e o produto aberto (`produtoId`). */
export function resetNavigation(
  navigation: ProductsNavigation,
  {
    query = '',
    produtoId,
    varianteId,
  }: { query?: string; produtoId?: string; varianteId?: string } = {},
) {
  navigation.router.push.mockReset()
  navigation.router.replace.mockReset()
  navigation.params = new URLSearchParams(query)
  navigation.routeParams = {
    ...(produtoId ? { produtoId } : {}),
    ...(varianteId ? { varianteId } : {}),
  }
  navigation.pathname =
    produtoId && varianteId
      ? `/produtos/${produtoId}/variantes/${varianteId}/estoque`
      : produtoId
        ? `/produtos/${produtoId}`
        : '/produtos'
}

export function activeIdentity(permissions: string[] = READ_WRITE): Identity {
  return buildIdentity({ activeTenantId: 'tenant-a', memberships: [membership({ permissions })] })
}

/** Sessão autenticada (login falso) com a identidade já carregada, antes de renderizar. */
export async function renderProducts(
  ui: ReactElement,
  {
    permissions = READ_WRITE,
    identity = activeIdentity(permissions),
    productGateway = createFakeProductGateway(),
    variantGateway = createFakeVariantGateway(),
    categoryGateway = createFakeCategoryGateway(),
    priceGateway = createFakePriceGateway(),
    stockGateway = createFakeStockGateway(),
  }: {
    permissions?: string[]
    identity?: Identity
    productGateway?: FakeProductGateway
    variantGateway?: FakeVariantGateway
    categoryGateway?: FakeCategoryGateway
    priceGateway?: FakePriceGateway
    stockGateway?: FakeStockGateway
  } = {},
) {
  const gateway = createFakeIdentityGateway({ getIdentity: ok(identity) })
  const store = makeStore({
    gateway,
    productGateway,
    variantGateway,
    categoryGateway,
    priceGateway,
    stockGateway,
    // Custo e valorização nunca chamam a API real nos testes de catálogo e estoque.
    valuationGateway: createFakeValuationGateway(),
    variantCostGateway: createFakeVariantCostGateway(),
    overheadRateGateway: createFakeOverheadRateGateway(),
    newIdempotencyKey: sequentialKeys(),
  })
  await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha-de-teste' }))
  await waitFor(() => {
    if (store.getState().identity.identity === null) throw new Error('identidade pendente')
  })
  const rendered = renderWithStore(<UnsavedChangesProvider>{ui}</UnsavedChangesProvider>, {
    store,
  })
  return {
    ...rendered,
    gateway,
    productGateway,
    variantGateway,
    categoryGateway,
    priceGateway,
    stockGateway,
  }
}
