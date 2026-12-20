// Apenas para testes: renderiza telas de ficha técnica com loja ativa e gateways falsos.
import { waitFor } from '@testing-library/react'
import type { ReactElement } from 'react'
import type { Mock } from 'vitest'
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
import { UnsavedChangesProvider } from '../../../identity/ui/UnsavedChanges'
import {
  createFakeMaterialGateway,
  type FakeMaterialGateway,
} from '../../../materials/application/testing/fakeMaterialGateway'
import {
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  NOW,
  type FakeMachineGateway,
  type FakeWorkCenterGateway,
} from '../../../resources/application/testing/fakeResourceGateways'
import {
  createFakeCategoryGateway,
  okResult,
} from '../../../catalog/application/testing/fakeCategoryGateway'
import { createFakeStockGateway } from '../../../inventory/application/testing/fakeStockGateway'
import { createFakePriceGateway } from '../../../pricing/application/testing/fakePriceGateway'
import { makeStore, type AppStore } from '../../../store/store'
import { renderWithStore } from '../../../test/renderWithStore'
import {
  createFakeSpecificationGateway,
  VARIANT_ID as FAKE_VARIANT_ID,
  type FakeSpecificationGateway,
} from '../../application/testing/fakeSpecificationGateway'

export const PRODUCT_ID = FAKE_PRODUCT_ID
export const VARIANT_ID = FAKE_VARIANT_ID

export const READ = ['catalog.products.read', 'engineering.read']
export const MANAGE = [...READ, 'engineering.manage']
/** Escritor completo: ficha, nomes de materiais e de recursos, e escrita no catálogo. */
export const ALL = [...MANAGE, 'materials.read', 'resources.read', 'catalog.products.write']

/**
 * Estado simulado de `next/navigation`. Cada arquivo de teste o cria com `vi.hoisted` e o liga
 * em `vi.mock('next/navigation', …)` (`useRouter`, `useSearchParams`, `useParams`,
 * `usePathname`).
 */
export interface EngineeringNavigation {
  router: { push: Mock; replace: Mock }
  params: URLSearchParams
  routeParams: Record<string, string>
  pathname: string
}

/** Limpa as chamadas e define o endereço: `query`, `produtoId`, `varianteId` e `versaoId`. */
export function resetNavigation(
  navigation: EngineeringNavigation,
  {
    query = '',
    produtoId = PRODUCT_ID,
    varianteId = VARIANT_ID,
    versaoId,
  }: { query?: string; produtoId?: string; varianteId?: string; versaoId?: string } = {},
) {
  navigation.router.push.mockReset()
  navigation.router.replace.mockReset()
  navigation.params = new URLSearchParams(query)
  navigation.routeParams = {
    ...(produtoId ? { produtoId } : {}),
    ...(varianteId ? { varianteId } : {}),
    ...(versaoId ? { versaoId } : {}),
  }
  const base = `/produtos/${produtoId}/variantes/${varianteId}/ficha-tecnica`
  navigation.pathname = versaoId ? `${base}/${versaoId}` : base
}

export function activeIdentity(permissions: string[] = ALL): Identity {
  return buildIdentity({ activeTenantId: 'tenant-a', memberships: [membership({ permissions })] })
}

export interface EngineeringGateways {
  specificationGateway?: FakeSpecificationGateway
  materialGateway?: FakeMaterialGateway
  workCenterGateway?: FakeWorkCenterGateway
  machineGateway?: FakeMachineGateway
  productGateway?: FakeProductGateway
  variantGateway?: FakeVariantGateway
}

/** Produto e variante padrão do roteiro (a variante `VARIANT_ID` do produto `PRODUCT_ID`). */
export const defaultProductGateway = () =>
  createFakeProductGateway({ get: okResult(product({ id: FAKE_PRODUCT_ID, status: 'active' })) })
export const defaultVariantGateway = () =>
  createFakeVariantGateway({ list: okResult([variant({ id: VARIANT_ID, productId: PRODUCT_ID })]) })

/** Sessão autenticada (login falso) com a identidade já carregada, antes de renderizar. */
export async function renderEngineering(
  ui: ReactElement,
  {
    permissions = ALL,
    identity = activeIdentity(permissions),
    specificationGateway = createFakeSpecificationGateway(),
    materialGateway = createFakeMaterialGateway(),
    workCenterGateway = createFakeWorkCenterGateway(),
    machineGateway = createFakeMachineGateway(),
    productGateway = defaultProductGateway(),
    variantGateway = defaultVariantGateway(),
    newIdempotencyKey,
    beforeRender,
  }: EngineeringGateways & {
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
    // backend local no ar (a página do produto consulta preço, estoque e categorias).
    categoryGateway: createFakeCategoryGateway(),
    priceGateway: createFakePriceGateway(),
    stockGateway: createFakeStockGateway(),
    specificationGateway,
    materialGateway,
    workCenterGateway,
    machineGateway,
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
    specificationGateway,
    materialGateway,
    workCenterGateway,
    machineGateway,
    productGateway,
    variantGateway,
  }
}
