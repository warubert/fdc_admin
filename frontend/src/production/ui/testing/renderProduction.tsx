// Apenas para testes: renderiza telas de produção com loja ativa e gateways falsos.
import { waitFor } from '@testing-library/react'
import type { ReactElement } from 'react'
import type { Mock } from 'vitest'
import { okResult } from '../../../catalog/application/testing/fakeCategoryGateway'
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
import { createFakeCategoryGateway } from '../../../catalog/application/testing/fakeCategoryGateway'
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
  createFakeEmployeeGateway,
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  NOW,
  type FakeMachineGateway,
  type FakeWorkCenterGateway,
} from '../../../resources/application/testing/fakeResourceGateways'
import { makeStore, type AppStore } from '../../../store/store'
import { renderWithStore } from '../../../test/renderWithStore'
import {
  createFakeProductionGateway,
  type FakeProductionGateway,
} from '../../application/testing/fakeProductionGateway'
import {
  createFakeOutputReportGateway,
  type FakeOutputReportGateway,
} from '../../application/testing/fakeOutputReportGateway'
import { createFakeActualCostGateway } from '../../../costing/application/testing/fakeActualCostGateway'
import type { FakeActualCostGateway } from '../../../costing/application/testing/fakeActualCostGateway'
import { VARIANT_ID as FIXTURE_VARIANT_ID } from '../../application/testing/productionFixtures'

export const PRODUCT_ID = FAKE_PRODUCT_ID
export const VARIANT_ID = FIXTURE_VARIANT_ID

export const READ = ['production.read']
export const MANAGE = [...READ, 'production.manage']
/** Escritor completo: nomes de materiais e recursos, colaboradores e o catálogo. */
export const ALL = [
  ...MANAGE,
  'catalog.products.read',
  'materials.read',
  'resources.read',
  'resources.employees.read',
]

/**
 * Estado simulado de `next/navigation`. Cada arquivo de teste o cria com `vi.hoisted` e o liga
 * em `vi.mock('next/navigation', …)` (`useRouter`, `useSearchParams`, `useParams`,
 * `usePathname`).
 */
export interface ProductionNavigation {
  router: { push: Mock; replace: Mock }
  params: URLSearchParams
  routeParams: Record<string, string>
  pathname: string
}

export function resetNavigation(
  navigation: ProductionNavigation,
  {
    query = '',
    ordemId,
    produtoId,
    varianteId,
    pathname = '/producao',
  }: {
    query?: string
    ordemId?: string
    produtoId?: string
    varianteId?: string
    pathname?: string
  } = {},
) {
  navigation.router.push.mockReset()
  navigation.router.replace.mockReset()
  navigation.params = new URLSearchParams(query)
  navigation.routeParams = {
    ...(ordemId ? { ordemId } : {}),
    ...(produtoId ? { produtoId } : {}),
    ...(varianteId ? { varianteId } : {}),
  }
  navigation.pathname = pathname
}

export function activeIdentity(permissions: string[] = ALL): Identity {
  return buildIdentity({ activeTenantId: 'tenant-a', memberships: [membership({ permissions })] })
}

export interface ProductionGateways {
  productionGateway?: FakeProductionGateway
  outputReportGateway?: FakeOutputReportGateway
  actualCostGateway?: FakeActualCostGateway
  materialGateway?: FakeMaterialGateway
  workCenterGateway?: FakeWorkCenterGateway
  machineGateway?: FakeMachineGateway
  productGateway?: FakeProductGateway
  variantGateway?: FakeVariantGateway
  employeeGateway?: ReturnType<typeof createFakeEmployeeGateway>
}

/** Produto e variante padrão do roteiro (a variante `VARIANT_ID` do produto `PRODUCT_ID`). */
export const defaultProductGateway = () =>
  createFakeProductGateway({ get: okResult(product({ id: FAKE_PRODUCT_ID, status: 'active' })) })
export const defaultVariantGateway = () =>
  createFakeVariantGateway({ list: okResult([variant({ id: VARIANT_ID, productId: PRODUCT_ID })]) })

/** Sessão autenticada (login falso) com a identidade já carregada, antes de renderizar. */
export async function renderProduction(
  ui: ReactElement,
  {
    permissions = ALL,
    identity = activeIdentity(permissions),
    productionGateway = createFakeProductionGateway(),
    outputReportGateway = createFakeOutputReportGateway(),
    actualCostGateway = createFakeActualCostGateway(),
    materialGateway = createFakeMaterialGateway(),
    workCenterGateway = createFakeWorkCenterGateway(),
    machineGateway = createFakeMachineGateway(),
    employeeGateway = createFakeEmployeeGateway(),
    productGateway = defaultProductGateway(),
    variantGateway = defaultVariantGateway(),
    newIdempotencyKey,
    beforeRender,
  }: ProductionGateways & {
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
    productionGateway,
    outputReportGateway,
    actualCostGateway,
    materialGateway,
    workCenterGateway,
    machineGateway,
    employeeGateway,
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
    productionGateway,
    outputReportGateway,
    actualCostGateway,
    materialGateway,
    workCenterGateway,
    machineGateway,
    employeeGateway,
    productGateway,
    variantGateway,
  }
}
