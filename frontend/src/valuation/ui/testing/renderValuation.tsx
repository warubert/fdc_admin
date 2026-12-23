// Apenas para testes: renderiza telas de valorização (a página da loja e as páginas de estoque da
// variante e do material) com loja ativa e gateways falsos.
import { act, screen, waitFor } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import type { ReactElement } from 'react'
import type { Mock } from 'vitest'
import {
  createFakeCategoryGateway,
  okResult,
} from '../../../catalog/application/testing/fakeCategoryGateway'
import {
  createFakeProductGateway,
  PRODUCT_ID as FAKE_PRODUCT_ID,
  product,
  type FakeProductGateway,
} from '../../../catalog/application/testing/fakeProductGateway'
import {
  createFakeVariantGateway,
  variant,
  type FakeVariantGateway,
} from '../../../catalog/application/testing/fakeVariantGateway'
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
import {
  createFakeMaterialGateway,
  materialDetails,
  type FakeMaterialGateway,
} from '../../../materials/application/testing/fakeMaterialGateway'
import {
  createFakeMaterialStockGateway,
  type FakeMaterialStockGateway,
} from '../../../materialStock/application/testing/fakeMaterialStockGateway'
import { createFakePriceGateway } from '../../../pricing/application/testing/fakePriceGateway'
import { NOW } from '../../../resources/application/testing/fakeResourceGateways'
import { makeStore, type AppStore } from '../../../store/store'
import { renderWithStore } from '../../../test/renderWithStore'
import {
  createFakeValuationGateway,
  MATERIAL_ID as FAKE_MATERIAL_ID,
  VARIANT_ID as FAKE_VARIANT_ID,
  type FakeValuationGateway,
} from '../../application/testing/fakeValuationGateway'

export const PRODUCT_ID = FAKE_PRODUCT_ID
export const VARIANT_ID = FAKE_VARIANT_ID
export const MATERIAL_ID = FAKE_MATERIAL_ID
export const SKU = 'CAM-AZUL-M'

/** Valorização (ver custo e valor do estoque). */
export const READ = ['inventory.stock.read', 'inventory.costs.read']
/** Valorização inicial e reavaliação. */
export const WRITE = [...READ, 'inventory.stock.adjust']
/** Leitura da página de estoque da variante com a seção de valorização. */
export const VARIANT_READ = ['catalog.products.read', ...READ]
export const VARIANT_WRITE = ['catalog.products.read', ...WRITE]
/** Leitura da página de estoque do material com a seção de valorização. */
export const MATERIAL_READ = ['materials.read', ...READ]
export const MATERIAL_WRITE = ['materials.read', ...WRITE]
/** Tudo o que as três páginas pedem. */
export const ALL = ['catalog.products.read', 'materials.read', ...WRITE]

/**
 * Estado simulado de `next/navigation`. Cada arquivo de teste o cria com `vi.hoisted` e o liga
 * em `vi.mock('next/navigation', …)` (`useRouter`, `useSearchParams`, `useParams`,
 * `usePathname`).
 */
export interface ValuationNavigation {
  router: { push: Mock; replace: Mock }
  params: URLSearchParams
  routeParams: Record<string, string>
  pathname: string
}

export const TENANT_PATH = '/custos/estoque'

/**
 * Limpa as chamadas e define o endereço. Sem `page`, a página da loja (`/custos/estoque`);
 * `variant` = estoque da variante; `material` = estoque do material.
 */
export function resetNavigation(
  navigation: ValuationNavigation,
  {
    page = 'tenant',
    query = '',
    produtoId = PRODUCT_ID,
    varianteId = VARIANT_ID,
    materialId = MATERIAL_ID,
  }: {
    page?: 'tenant' | 'variant' | 'material'
    query?: string
    produtoId?: string
    varianteId?: string
    materialId?: string
  } = {},
) {
  navigation.router.push.mockReset()
  navigation.router.replace.mockReset()
  navigation.params = new URLSearchParams(query)
  if (page === 'variant') {
    navigation.routeParams = { produtoId, varianteId }
    navigation.pathname = `/produtos/${produtoId}/variantes/${varianteId}/estoque`
  } else if (page === 'material') {
    navigation.routeParams = { materialId }
    navigation.pathname = `/materiais/${materialId}/estoque`
  } else {
    navigation.routeParams = {}
    navigation.pathname = TENANT_PATH
  }
}

export function activeIdentity(permissions: string[] = ALL): Identity {
  return buildIdentity({ activeTenantId: 'tenant-a', memberships: [membership({ permissions })] })
}

export interface ValuationGateways {
  valuationGateway?: FakeValuationGateway
  stockGateway?: FakeStockGateway
  materialStockGateway?: FakeMaterialStockGateway
  materialGateway?: FakeMaterialGateway
  productGateway?: FakeProductGateway
  variantGateway?: FakeVariantGateway
}

/** Produto e variante padrão (a variante `VARIANT_ID` do produto `PRODUCT_ID`). */
export const defaultProductGateway = () =>
  createFakeProductGateway({ get: okResult(product({ id: FAKE_PRODUCT_ID, status: 'active' })) })
export const defaultVariantGateway = () =>
  createFakeVariantGateway({
    list: okResult([variant({ id: VARIANT_ID, productId: PRODUCT_ID, sku: SKU })]),
  })
/** Material "Tecido algodão" (`MATERIAL_ID`), em metros. */
export const defaultMaterialGateway = () =>
  createFakeMaterialGateway({ get: okResult(materialDetails({ id: MATERIAL_ID })) })

/** Sessão autenticada (login falso) com a identidade já carregada, antes de renderizar. */
export async function renderValuation(
  ui: ReactElement,
  {
    permissions = ALL,
    identity = activeIdentity(permissions),
    valuationGateway = createFakeValuationGateway(),
    stockGateway = createFakeStockGateway(),
    materialStockGateway = createFakeMaterialStockGateway(),
    materialGateway = defaultMaterialGateway(),
    productGateway = defaultProductGateway(),
    variantGateway = defaultVariantGateway(),
    newIdempotencyKey,
    beforeRender,
  }: ValuationGateways & {
    permissions?: string[]
    identity?: Identity
    newIdempotencyKey?: () => string
    /** Ajusta o store depois do login e antes de renderizar. */
    beforeRender?: (store: AppStore) => void
  } = {},
) {
  const gateway = createFakeIdentityGateway({ getIdentity: ok(identity) })
  let keyCount = 0
  const store = makeStore({
    gateway,
    clock: { now: () => NOW },
    // Todas as portas usadas pelas telas são falsas: nenhuma chamada HTTP real, mesmo com um
    // backend local no ar (a página do produto consulta preço e categorias).
    categoryGateway: createFakeCategoryGateway(),
    priceGateway: createFakePriceGateway(),
    valuationGateway,
    stockGateway,
    materialStockGateway,
    materialGateway,
    productGateway,
    variantGateway,
    newIdempotencyKey: newIdempotencyKey ?? (() => `chave-${(keyCount += 1)}`),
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
    valuationGateway,
    stockGateway,
    materialStockGateway,
    materialGateway,
    productGateway,
    variantGateway,
  }
}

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
    valuationGateway = createFakeValuationGateway(),
    stockGateway = createFakeStockGateway(),
    materialStockGateway = createFakeMaterialStockGateway(),
    materialGateway = defaultMaterialGateway(),
    productGateway = defaultProductGateway(),
    variantGateway = defaultVariantGateway(),
    permissions = ALL,
    betaPermissions = permissions,
  }: ValuationGateways & { permissions?: string[]; betaPermissions?: string[] } = {},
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
        categoryGateway: createFakeCategoryGateway(),
        priceGateway: createFakePriceGateway(),
        valuationGateway,
        stockGateway,
        materialStockGateway,
        materialGateway,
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
    valuationGateway,
    stockGateway,
    materialStockGateway,
    materialGateway,
    productGateway,
    variantGateway,
  }
}

export async function switchToBeta(user: UserEvent) {
  await user.click(screen.getByRole('button', { name: /Trocar de loja/ }))
  await user.click(screen.getByRole('button', { name: /Loja Beta/ }))
}
