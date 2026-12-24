import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadCategoryPage } from '../catalog/application/categoryThunks'
import {
  createFakeCategoryGateway,
  category,
  okResult,
} from '../catalog/application/testing/fakeCategoryGateway'
import { loadProductPage } from '../catalog/application/productThunks'
import {
  createFakeProductGateway,
  product,
} from '../catalog/application/testing/fakeProductGateway'
import {
  createFakeVariantGateway,
  variant,
} from '../catalog/application/testing/fakeVariantGateway'
import { loadVariantPage } from '../catalog/application/variantThunks'
import { issueIdempotencyKey, loadVariantStock } from '../inventory/application/stockThunks'
import { createFakeStockGateway } from '../inventory/application/testing/fakeStockGateway'
import { loadMaterialCategoryPage } from '../materials/application/materialCategoryThunks'
import { loadMaterialPage } from '../materials/application/materialThunks'
import {
  createFakeMaterialCategoryGateway,
  materialCategory,
} from '../materials/application/testing/fakeMaterialCategoryGateway'
import {
  createFakeMaterialGateway,
  material,
} from '../materials/application/testing/fakeMaterialGateway'
import { loadWorkCenterPage } from '../resources/application/workCenterThunks'
import {
  createFakeWorkCenterGateway,
  okResult as resourcesOk,
  workCenter,
} from '../resources/application/testing/fakeResourceGateways'
import { initialWorkCentersState } from '../resources/state/workCentersSlice'
import { loadVariantPrice } from '../pricing/application/priceThunks'
import {
  createFakePriceGateway,
  variantPrice,
} from '../pricing/application/testing/fakePriceGateway'
import { loadIdentity, login } from '../identity/application/thunks'
import { sessionEnded, tenantContextReset } from '../identity/state/events'
import { initialMaterialStockState } from '../materialStock/state/materialStockSlice'
import {
  createFakeSpecificationGateway,
  okResult as specificationOk,
  summary as specificationSummary,
  VARIANT_ID,
} from '../engineering/application/testing/fakeSpecificationGateway'
import { loadVersionPage } from '../engineering/application/specificationThunks'
import { initialSpecificationReferencesState } from '../engineering/state/specificationReferencesSlice'
import { initialSpecificationsState } from '../engineering/state/specificationsSlice'
import { costingThunks } from '../costing/application/costingThunk'
import type { CostingDeps } from '../costing/application/ports'
import {
  createFakeOverheadRateGateway,
  okResult as overheadOk,
} from '../costing/application/testing/fakeOverheadRateGateway'
import {
  createFakeVariantCostGateway,
  okResult as variantCostOk,
} from '../costing/application/testing/fakeVariantCostGateway'
import {
  effectiveOverheadRate,
  VARIANT_ID as COSTING_VARIANT_ID,
  variantCost as costingVariantCost,
} from '../costing/application/testing/costingFixtures'
import { initialOverheadRatesState } from '../costing/state/overheadRatesSlice'
import { initialVariantCostsState } from '../costing/state/variantCostsSlice'
import {
  createFakeValuationGateway,
  okResult as valuationOk,
  valuationList,
} from '../valuation/application/testing/fakeValuationGateway'
import { initialValuationsState } from '../valuation/state/valuationsSlice'
import { createFakeProductionGateway } from '../production/application/testing/fakeProductionGateway'
import { loadOrder } from '../production/application/orderThunks'
import { initialProductionOrdersState } from '../production/state/productionOrdersSlice'
import { initialProductionRecordsState } from '../production/state/productionRecordsSlice'
import type { IdentityGateway } from '../identity/application/ports'
import { useAppStore } from './hooks'
import { makeStore, type StoreDeps } from './store'
import StoreProvider from './StoreProvider'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function minimalGateway(): IdentityGateway {
  return {
    login: async () => ({ ok: false, error: { kind: 'unexpected' } }),
    logout: async () => ({ ok: true, value: undefined }),
    refresh: async () => ({ ok: false, error: { kind: 'unauthorized' } }),
    getIdentity: async () => ({
      ok: true,
      value: {
        user: { id: 'user-1', email: 'pessoa@example.test' },
        memberships: [],
        activeTenantId: null,
      },
    }),
    selectTenant: async () => ({ ok: false, error: { kind: 'unexpected' } }),
    requestPasswordReset: async () => ({ ok: true, value: undefined }),
    confirmPasswordReset: async () => ({ ok: true, value: undefined }),
  }
}

describe('Redux store', () => {
  it('creates an independent store on each call', () => {
    const first = makeStore()
    const second = makeStore()

    expect(first).not.toBe(second)
    expect(Object.keys(first.getState()).sort()).toEqual([
      'actualCosts',
      'categories',
      'costReports',
      'employees',
      'identity',
      'jobFunctions',
      'machines',
      'materialCategories',
      'materialStock',
      'materials',
      'outputReports',
      'overheadRates',
      'prices',
      'productionOrders',
      'productionRecords',
      'products',
      'resourceRates',
      'session',
      'specificationReferences',
      'specifications',
      'stock',
      'valuations',
      'variantCosts',
      'variants',
      'workCenters',
    ])
  })

  it('registra o slice de estoque de materiais vazio e volta ao inicial na troca de loja', () => {
    const store = makeStore()
    expect(store.getState().materialStock).toEqual(initialMaterialStockState)
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    expect(store.getState().materialStock).toEqual(initialMaterialStockState)
  })

  it('registra o slice de preços vazio e usa o gateway de preço injetado', async () => {
    const priceGateway = createFakePriceGateway({
      get: okResult(variantPrice({ variantId: 'v1' })),
    })
    const store = makeStore({ priceGateway })
    expect(store.getState().prices.entries).toEqual({})
    await store.dispatch(loadVariantPrice({ variantId: 'v1' }))
    expect(priceGateway.calls.get).toHaveLength(1)
    expect(store.getState().prices.entries.v1).toMatchObject({ status: 'priced', amount: '129.90' })
  })

  it('registra o slice de estoque vazio e usa o gateway e o gerador de chave injetados', async () => {
    const stockGateway = createFakeStockGateway({
      getBalance: okResult({ variantId: 'v1', quantity: 5 }),
    })
    const store = makeStore({ stockGateway, newIdempotencyKey: () => 'chave-fixa' })
    expect(store.getState().stock.balances).toEqual({})
    await store.dispatch(loadVariantStock({ variantId: 'v1' }))
    expect(stockGateway.calls.getBalance).toHaveLength(1)
    expect(store.getState().stock.balances.v1).toMatchObject({ status: 'ready', quantity: 5 })
    expect(store.dispatch(issueIdempotencyKey())).toBe('chave-fixa')
  })

  it('registra os slices de materiais vazios e usa os gateways injetados', async () => {
    const materialGateway = createFakeMaterialGateway({ list: okResult([material()]) })
    const materialCategoryGateway = createFakeMaterialCategoryGateway({
      list: okResult([materialCategory('mc-1')]),
    })
    const store = makeStore({ materialGateway, materialCategoryGateway })
    expect(store.getState().materials.page.items).toEqual([])
    expect(store.getState().materialCategories.page.items).toEqual([])
    await store.dispatch(loadMaterialPage({ page: 1, status: null }))
    await store.dispatch(loadMaterialCategoryPage({ page: 1 }))
    expect(materialGateway.calls.list).toHaveLength(1)
    expect(materialCategoryGateway.calls.list).toHaveLength(1)
    expect(store.getState().materials.page.items).toEqual([material()])
    expect(store.getState().materialCategories.page.items).toEqual([materialCategory('mc-1')])
  })

  it('registra o slice de centros de trabalho, usa o gateway injetado e limpa na troca de loja', async () => {
    const workCenterGateway = createFakeWorkCenterGateway({ list: resourcesOk([workCenter()]) })
    const store = makeStore({ workCenterGateway })
    expect(store.getState().workCenters).toEqual(initialWorkCentersState)
    await store.dispatch(loadWorkCenterPage({ page: 1, status: null }))
    expect(workCenterGateway.calls.list).toHaveLength(1)
    expect(store.getState().workCenters.list.items).toEqual([workCenter()])
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    expect(store.getState().workCenters.list.items).toEqual([])
    expect(store.getState().workCenters.listRequired).toBe(true)
  })

  it('sem injeção, o gateway de centros usa o mesmo token da identidade', async () => {
    const calls = stubApi({ refresh: 200 })
    const store = makeStore()
    await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
    await new Promise((resolve) => setTimeout(resolve, 0))
    calls.length = 0
    await store.dispatch(loadWorkCenterPage({ page: 1, status: null }))
    expect(calls).toEqual(['/api/v1/admin/resources/work-centers Bearer new-token'])
  })

  it('registra os slices de ficha técnica, usa o gateway injetado e limpa na troca de loja', async () => {
    const specificationGateway = createFakeSpecificationGateway({
      listVersions: specificationOk([specificationSummary()]),
    })
    const store = makeStore({ specificationGateway })
    expect(store.getState().specifications).toEqual(initialSpecificationsState)
    expect(store.getState().specificationReferences).toEqual(initialSpecificationReferencesState)
    await store.dispatch(loadVersionPage({ variantId: VARIANT_ID, page: 1 }))
    expect(specificationGateway.calls.listVersions).toHaveLength(1)
    expect(store.getState().specifications.list.items).toEqual([specificationSummary()])
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    expect(store.getState().specifications).toEqual(initialSpecificationsState)
  })

  it('sem injeção, o gateway de ficha técnica usa o mesmo token da identidade', async () => {
    const calls = stubApi({ refresh: 200 })
    const store = makeStore()
    await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
    await new Promise((resolve) => setTimeout(resolve, 0))
    calls.length = 0
    await store.dispatch(loadVersionPage({ variantId: VARIANT_ID, page: 1 }))
    expect(calls).toEqual([
      `/api/v1/admin/engineering/variants/${VARIANT_ID}/specification-versions Bearer new-token`,
    ])
  })

  describe('custeio', () => {
    const createCostingThunk = costingThunks<CostingDeps>()
    const getCost = createCostingThunk<unknown, string>('test/costing/cost', (id, extra) =>
      extra.variantCostGateway.getVariantCost(id, extra.requestScope.signal()),
    )
    const getEffective = createCostingThunk<unknown>('test/costing/effective', (_, extra) =>
      extra.overheadRateGateway.getEffectiveOverheadRate(extra.requestScope.signal()),
    )

    it('registra os slices de custeio vazios, usa os gateways injetados e limpa na troca de loja', async () => {
      const variantCostGateway = createFakeVariantCostGateway({
        getVariantCost: variantCostOk(costingVariantCost()),
      })
      const overheadRateGateway = createFakeOverheadRateGateway({
        getEffectiveOverheadRate: overheadOk(effectiveOverheadRate()),
      })
      const store = makeStore({ variantCostGateway, overheadRateGateway })
      expect(store.getState().variantCosts).toEqual(initialVariantCostsState)
      expect(store.getState().overheadRates).toEqual(initialOverheadRatesState)
      await store.dispatch(getCost(COSTING_VARIANT_ID))
      await store.dispatch(getEffective())
      expect(variantCostGateway.calls.getVariantCost).toHaveLength(1)
      expect(overheadRateGateway.calls.getEffectiveOverheadRate).toHaveLength(1)
      store.dispatch(tenantContextReset({ reason: 'switch' }))
      store.dispatch(sessionEnded({ reason: 'logout' }))
      expect(store.getState().variantCosts).toEqual(initialVariantCostsState)
      expect(store.getState().overheadRates).toEqual(initialOverheadRatesState)
    })

    it('sem injeção, os gateways de custeio usam o mesmo token da identidade', async () => {
      const calls = stubApi({ refresh: 200 })
      const store = makeStore()
      await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
      await new Promise((resolve) => setTimeout(resolve, 0))
      calls.length = 0
      await store.dispatch(getCost(COSTING_VARIANT_ID))
      await store.dispatch(getEffective())
      expect(calls).toEqual([
        `/api/v1/admin/costing/variants/${COSTING_VARIANT_ID}/cost Bearer new-token`,
        '/api/v1/admin/costing/overhead-rates/effective Bearer new-token',
      ])
    })
  })

  it('registra os slices de produção, usa o gateway injetado e limpa na troca de loja', async () => {
    const productionGateway = createFakeProductionGateway()
    const store = makeStore({ productionGateway })
    expect(store.getState().productionOrders).toEqual(initialProductionOrdersState)
    expect(store.getState().productionRecords).toEqual(initialProductionRecordsState)
    await store.dispatch(loadOrder({ id: 'ordem-1' }))
    expect(productionGateway.calls.getOrder).toHaveLength(1)
    expect(store.getState().productionOrders.orders['ordem-1']?.status).toBe('ready')
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    expect(store.getState().productionOrders).toEqual(initialProductionOrdersState)
  })

  it('registra o slice de valorização, usa o gateway injetado e limpa na troca de loja', async () => {
    const valuationGateway = createFakeValuationGateway({
      listValuation: valuationOk(valuationList()),
    })
    const store = makeStore({ valuationGateway })
    expect(store.getState().valuations).toEqual(initialValuationsState)
    await store.dispatch(listValuation)
    expect(valuationGateway.calls.listValuation).toHaveLength(1)
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    expect(store.getState().valuations).toEqual(initialValuationsState)
  })

  it('sem injeção, o gateway de valorização usa o mesmo token da identidade', async () => {
    const calls = stubApi({ refresh: 200 })
    const store = makeStore()
    await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
    await new Promise((resolve) => setTimeout(resolve, 0))
    calls.length = 0
    await store.dispatch(listValuation)
    expect(calls).toEqual(['/api/v1/admin/inventory/valuation Bearer new-token'])
  })

  it('gera chaves de idempotência únicas por padrão', () => {
    const store = makeStore()
    const first = store.dispatch(issueIdempotencyKey())
    expect(first).toMatch(/^[0-9a-f-]{36}$/)
    expect(store.dispatch(issueIdempotencyKey())).not.toBe(first)
  })

  it('registers the session and identity slices', () => {
    const state = makeStore().getState()
    expect(state.session.status).toBe('anonymous')
    expect(state.identity.status).toBe('idle')
  })

  it('does not warn about an invalid root reducer', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    makeStore()

    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
  })

  it('passes injected dependencies to thunks as extraArgument', async () => {
    const gateway = minimalGateway()
    const getIdentity = vi.spyOn(gateway, 'getIdentity')
    const store = makeStore({ gateway })

    await store.dispatch(loadIdentity())

    expect(getIdentity).toHaveBeenCalledTimes(1)
    expect(store.getState().identity.identity?.user.email).toBe('pessoa@example.test')
  })

  it('creates fresh dependencies for each store', async () => {
    const first = makeStore({ gateway: minimalGateway() })
    const second = makeStore()
    await first.dispatch(loadIdentity())
    expect(second.getState().identity.identity).toBeNull()
  })

  it('ao receber 401, renova pelo cookie e repete a consulta com o novo token', async () => {
    const calls = stubApi({ refresh: 200 })
    const store = makeStore()

    await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(store.getState().session).toMatchObject({
      status: 'authenticated',
      expiresAt: EXPIRES_AT + 900,
    })
    expect(store.getState().identity.status).toBe('ready')
    expect(calls).toEqual([
      '/api/v1/auth/login',
      '/api/v1/identity Bearer old-token',
      '/api/v1/auth/refresh',
      '/api/v1/identity Bearer new-token',
    ])
  })

  it('ao receber 401 sem renovação possível, encerra a sessão como revogada', async () => {
    stubApi({ refresh: 401 })
    const store = makeStore()

    await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(store.getState().session).toMatchObject({ status: 'anonymous', endReason: 'revoked' })
  })

  it('registra o slice de categorias vazio', () => {
    expect(makeStore().getState().categories.page.items).toEqual([])
  })

  it('usa o gateway de categorias injetado', async () => {
    const categoryGateway = createFakeCategoryGateway({ list: okResult([category('a')]) })
    const store = makeStore({ categoryGateway })
    await store.dispatch(loadCategoryPage({ page: 1 }))
    expect(categoryGateway.calls.list).toHaveLength(1)
    expect(store.getState().categories.page.items).toEqual([category('a')])
  })

  it('sem injeção, o gateway de categorias usa o mesmo token da identidade', async () => {
    const calls = stubApi({ refresh: 200 })
    const store = makeStore()
    await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
    await new Promise((resolve) => setTimeout(resolve, 0))
    calls.length = 0
    await store.dispatch(loadCategoryPage({ page: 1 }))
    expect(calls).toEqual(['/api/v1/admin/catalog/categories Bearer new-token'])
  })

  it.each([
    ['troca de loja', tenantContextReset({ reason: 'switch' })],
    ['fim da sessão', sessionEnded({ reason: 'logout' })],
  ])('%s limpa as categorias', async (_, action) => {
    const categoryGateway = createFakeCategoryGateway({ list: okResult([category('a')]) })
    const store = makeStore({ categoryGateway })
    await store.dispatch(loadCategoryPage({ page: 1 }))
    store.dispatch(action)
    expect(store.getState().categories.page.items).toEqual([])
  })

  it('registra os slices de produtos e variantes vazios', () => {
    const state = makeStore().getState()
    expect(state.products.list.items).toEqual([])
    expect(state.variants.items).toEqual([])
  })

  it('usa os gateways de produto e de variante injetados', async () => {
    const productGateway = createFakeProductGateway({ list: okResult([product()]) })
    const variantGateway = createFakeVariantGateway({ list: okResult([variant()]) })
    const store = makeStore({ productGateway, variantGateway })
    await store.dispatch(loadProductPage({ page: 1, status: null }))
    await store.dispatch(loadVariantPage({ productId: 'p1', page: 1 }))
    expect(productGateway.calls.list).toHaveLength(1)
    expect(variantGateway.calls.list).toHaveLength(1)
    expect(store.getState().products.list.items).toEqual([product()])
    expect(store.getState().variants.items).toEqual([variant()])
  })

  it('sem injeção, os gateways de produto e variante usam o mesmo token da identidade', async () => {
    const calls = stubApi({ refresh: 200 })
    const store = makeStore()
    await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
    await new Promise((resolve) => setTimeout(resolve, 0))
    calls.length = 0
    await store.dispatch(loadProductPage({ page: 1, status: null }))
    await store.dispatch(loadVariantPage({ productId: 'p1', page: 1 }))
    expect(calls).toEqual([
      '/api/v1/admin/catalog/products Bearer new-token',
      '/api/v1/admin/catalog/products/p1/variants Bearer new-token',
    ])
  })

  it.each([
    ['troca de loja', tenantContextReset({ reason: 'switch' })],
    ['fim da sessão', sessionEnded({ reason: 'logout' })],
  ])('%s limpa produtos e variantes', async (_, action) => {
    const productGateway = createFakeProductGateway({ list: okResult([product()]) })
    const variantGateway = createFakeVariantGateway({ list: okResult([variant()]) })
    const store = makeStore({ productGateway, variantGateway })
    await store.dispatch(loadProductPage({ page: 1, status: null }))
    await store.dispatch(loadVariantPage({ productId: 'p1', page: 1 }))
    store.dispatch(action)
    expect(store.getState().products.list.items).toEqual([])
    expect(store.getState().variants.items).toEqual([])
  })

  it('provides the store to client components', () => {
    function StoreConsumer() {
      const store = useAppStore()
      return createElement('p', null, store.getState().session.status)
    }

    const markup = renderToStaticMarkup(
      createElement(StoreProvider, null, createElement(StoreConsumer)),
    )

    expect(markup).toBe('<p>anonymous</p>')
  })
})

/** Consulta direta ao gateway de valorização injetado nas deps do store (ainda sem thunks). */
const listValuation = (_dispatch: unknown, _getState: unknown, extra: StoreDeps) =>
  extra.valuationGateway.listValuation({ limit: 25, offset: 0 })

const EXPIRES_AT = 4_102_444_800

/** API falsa: o token antigo recebe 401 em /identity; refresh devolve `new-token`. */
function stubApi({ refresh }: { refresh: 200 | 401 }) {
  const calls: string[] = []
  const error = { error: { code: 'unauthenticated', message: 'x' } }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const path = new URL(request.url).pathname
      const auth = request.headers.get('Authorization')
      calls.push(auth ? `${path} ${auth}` : path)
      if (path === '/api/v1/auth/login') {
        return Response.json({
          access_token: 'old-token',
          token_type: 'Bearer',
          expires_at: EXPIRES_AT,
        })
      }
      if (path === '/api/v1/auth/refresh') {
        return refresh === 200
          ? Response.json({
              access_token: 'new-token',
              token_type: 'Bearer',
              expires_at: EXPIRES_AT + 900,
            })
          : Response.json(error, { status: 401 })
      }
      if (
        (path === '/api/v1/admin/catalog/categories' ||
          path === '/api/v1/admin/catalog/products' ||
          path === '/api/v1/admin/catalog/products/p1/variants' ||
          path === '/api/v1/admin/resources/work-centers' ||
          path === '/api/v1/admin/inventory/valuation' ||
          path === `/api/v1/admin/costing/variants/${COSTING_VARIANT_ID}/cost` ||
          path === '/api/v1/admin/costing/overhead-rates/effective' ||
          path === `/api/v1/admin/engineering/variants/${VARIANT_ID}/specification-versions`) &&
        auth === 'Bearer new-token'
      ) {
        return Response.json([])
      }
      if (path === '/api/v1/identity' && auth === 'Bearer new-token') {
        return Response.json({
          id: 'u',
          email: 'e@x.test',
          memberships: [],
          active_tenant_id: null,
        })
      }
      return Response.json(error, { status: 401 })
    }),
  )
  return calls
}

describe('store da etapa 14', () => {
  it('registra os slices do custo real e dos relatórios', () => {
    const state = makeStore().getState()
    expect(state.actualCosts).toEqual({ byOrder: {} })
    expect(state.costReports).toEqual({ orders: { status: 'idle' }, variants: { status: 'idle' } })
    expect(state.outputReports).toEqual({ output: { status: 'idle' } })
  })
})
