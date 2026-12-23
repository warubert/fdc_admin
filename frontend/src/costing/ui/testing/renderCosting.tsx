// Apenas para testes: renderiza telas de custeio com loja ativa e gateways falsos. A valorização
// não é falsa aqui: telas de custeio não a consultam e o store usa o gateway padrão.
import { waitFor } from '@testing-library/react'
import type { ReactElement } from 'react'
import type { Mock } from 'vitest'
import { createFakeCategoryGateway } from '../../../catalog/application/testing/fakeCategoryGateway'
import {
  createFakeProductGateway,
  product,
  type FakeProductGateway,
} from '../../../catalog/application/testing/fakeProductGateway'
import {
  createFakeVariantGateway,
  variant,
  type FakeVariantGateway,
} from '../../../catalog/application/testing/fakeVariantGateway'
import { okResult } from '../../../catalog/application/testing/fakeCategoryGateway'
import {
  buildIdentity,
  createFakeIdentityGateway,
  membership,
  ok,
} from '../../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../../identity/application/thunks'
import type { Identity } from '../../../identity/domain/types'
import { UnsavedChangesProvider } from '../../../identity/ui/UnsavedChanges'
import { createFakeStockGateway } from '../../../inventory/application/testing/fakeStockGateway'
import {
  createFakeMaterialGateway,
  type FakeMaterialGateway,
} from '../../../materials/application/testing/fakeMaterialGateway'
import { createFakePriceGateway } from '../../../pricing/application/testing/fakePriceGateway'
import {
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  NOW,
  type FakeMachineGateway,
  type FakeWorkCenterGateway,
} from '../../../resources/application/testing/fakeResourceGateways'
import { makeStore, type AppStore } from '../../../store/store'
import { renderWithStore } from '../../../test/renderWithStore'
import {
  PRODUCT_ID as FIXTURE_PRODUCT_ID,
  STANDARD_COST_ID as FIXTURE_STANDARD_COST_ID,
  VARIANT_ID as FIXTURE_VARIANT_ID,
} from '../../application/testing/costingFixtures'
import {
  createFakeActualCostGateway,
  type FakeActualCostGateway,
} from '../../application/testing/fakeActualCostGateway'
import {
  createFakeOverheadRateGateway,
  type FakeOverheadRateGateway,
} from '../../application/testing/fakeOverheadRateGateway'
import {
  createFakeVariantCostGateway,
  type FakeVariantCostGateway,
} from '../../application/testing/fakeVariantCostGateway'

export const PRODUCT_ID = FIXTURE_PRODUCT_ID
export const VARIANT_ID = FIXTURE_VARIANT_ID
export const STANDARD_COST_ID = FIXTURE_STANDARD_COST_ID

export const COSTING_READ = ['catalog.products.read', 'costing.read']
export const COSTING_MANAGE = [...COSTING_READ, 'costing.manage']
/** Leitor completo de custos: nomes de materiais e de recursos para a composição. */
export const COSTING_READ_ALL = [...COSTING_READ, 'materials.read', 'resources.read']
/** Gestor completo: custo, nomes de materiais e de recursos, e escrita no catálogo. */
export const ALL = [...COSTING_MANAGE, 'materials.read', 'resources.read', 'catalog.products.write']

/**
 * Estado simulado de `next/navigation`. Cada arquivo de teste o cria com `vi.hoisted` e o liga
 * em `vi.mock('next/navigation', …)` (`useRouter`, `useSearchParams`, `useParams`,
 * `usePathname`).
 */
export interface CostingNavigation {
  router: { push: Mock; replace: Mock }
  params: URLSearchParams
  routeParams: Record<string, string>
  pathname: string
}

/**
 * Limpa as chamadas e define o endereço. Com `produtoId`/`varianteId` (padrão) o endereço é o do
 * custo da variante, e com `padraoId` o do snapshot; `pathname` troca o endereço (por exemplo,
 * `/custos/overhead`), sem parâmetros de rota.
 */
export function resetNavigation(
  navigation: CostingNavigation,
  {
    query = '',
    produtoId = PRODUCT_ID,
    varianteId = VARIANT_ID,
    padraoId,
    pathname,
  }: {
    query?: string
    produtoId?: string
    varianteId?: string
    padraoId?: string
    pathname?: string
  } = {},
) {
  navigation.router.push.mockReset()
  navigation.router.replace.mockReset()
  navigation.params = new URLSearchParams(query)
  if (pathname !== undefined) {
    navigation.routeParams = {}
    navigation.pathname = pathname
    return
  }
  navigation.routeParams = {
    ...(produtoId ? { produtoId } : {}),
    ...(varianteId ? { varianteId } : {}),
    ...(padraoId ? { padraoId } : {}),
  }
  const base = `/produtos/${produtoId}/variantes/${varianteId}/custo`
  navigation.pathname = padraoId ? `${base}/padroes/${padraoId}` : base
}

export function activeIdentity(permissions: string[] = ALL): Identity {
  return buildIdentity({ activeTenantId: 'tenant-a', memberships: [membership({ permissions })] })
}

export interface CostingGateways {
  variantCostGateway?: FakeVariantCostGateway
  actualCostGateway?: FakeActualCostGateway
  overheadRateGateway?: FakeOverheadRateGateway
  materialGateway?: FakeMaterialGateway
  workCenterGateway?: FakeWorkCenterGateway
  machineGateway?: FakeMachineGateway
  productGateway?: FakeProductGateway
  variantGateway?: FakeVariantGateway
}

/** Produto e variante padrão do custo (a variante `VARIANT_ID` do produto `PRODUCT_ID`). */
export const defaultProductGateway = () =>
  createFakeProductGateway({ get: okResult(product({ id: PRODUCT_ID, status: 'active' })) })
export const defaultVariantGateway = () =>
  createFakeVariantGateway({ list: okResult([variant({ id: VARIANT_ID, productId: PRODUCT_ID })]) })

/** Sessão autenticada (login falso) com a identidade já carregada, antes de renderizar. */
export async function renderCosting(
  ui: ReactElement,
  {
    permissions = ALL,
    identity = activeIdentity(permissions),
    variantCostGateway = createFakeVariantCostGateway(),
    actualCostGateway = createFakeActualCostGateway(),
    overheadRateGateway = createFakeOverheadRateGateway(),
    materialGateway = createFakeMaterialGateway(),
    workCenterGateway = createFakeWorkCenterGateway(),
    machineGateway = createFakeMachineGateway(),
    productGateway = defaultProductGateway(),
    variantGateway = defaultVariantGateway(),
    newIdempotencyKey,
    beforeRender,
  }: CostingGateways & {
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
    variantCostGateway,
    actualCostGateway,
    overheadRateGateway,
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
    variantCostGateway,
    actualCostGateway,
    overheadRateGateway,
    materialGateway,
    workCenterGateway,
    machineGateway,
    productGateway,
    variantGateway,
  }
}
