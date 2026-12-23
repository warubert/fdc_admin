import { combineSlices, configureStore } from '@reduxjs/toolkit'
import { apiBaseUrl } from '../api/client'
import type { CatalogDeps } from '../catalog/application/ports'
import { createHttpCategoryGateway } from '../catalog/infrastructure/httpCategoryGateway'
import { createHttpProductGateway } from '../catalog/infrastructure/httpProductGateway'
import { createHttpVariantGateway } from '../catalog/infrastructure/httpVariantGateway'
import { categoriesSlice } from '../catalog/state/categoriesSlice'
import { productsSlice } from '../catalog/state/productsSlice'
import { variantsSlice } from '../catalog/state/variantsSlice'
import type { MaterialsDeps } from '../materials/application/ports'
import { createHttpMaterialCategoryGateway } from '../materials/infrastructure/httpMaterialCategoryGateway'
import { createHttpMaterialGateway } from '../materials/infrastructure/httpMaterialGateway'
import { materialCategoriesSlice } from '../materials/state/materialCategoriesSlice'
import { materialsSlice } from '../materials/state/materialsSlice'
import type { MaterialStockDeps } from '../materialStock/application/ports'
import { createHttpMaterialStockGateway } from '../materialStock/infrastructure/httpMaterialStockGateway'
import { materialStockSlice } from '../materialStock/state/materialStockSlice'
import type { InventoryDeps } from '../inventory/application/ports'
import { createHttpStockGateway } from '../inventory/infrastructure/httpStockGateway'
import { stockSlice } from '../inventory/state/stockSlice'
import { createCredentialStore, createRequestScope } from '../identity/application/credentials'
import type { IdentityDeps } from '../identity/application/ports'
import { renewSession } from '../identity/application/thunks'
import { createHttpIdentityGateway } from '../identity/infrastructure/httpIdentityGateway'
import { identitySlice } from '../identity/state/identitySlice'
import { sessionSlice } from '../identity/state/sessionSlice'
import type { ResourcesDeps } from '../resources/application/ports'
import { createHttpEmployeeGateway } from '../resources/infrastructure/httpEmployeeGateway'
import { createHttpJobFunctionGateway } from '../resources/infrastructure/httpJobFunctionGateway'
import { createHttpMachineGateway } from '../resources/infrastructure/httpMachineGateway'
import { createHttpWorkCenterGateway } from '../resources/infrastructure/httpWorkCenterGateway'
import { employeesSlice } from '../resources/state/employeesSlice'
import { jobFunctionsSlice } from '../resources/state/jobFunctionsSlice'
import { machinesSlice } from '../resources/state/machinesSlice'
import { resourceRatesSlice } from '../resources/state/resourceRatesSlice'
import { workCentersSlice } from '../resources/state/workCentersSlice'
import type { EngineeringDeps } from '../engineering/application/ports'
import { createHttpSpecificationGateway } from '../engineering/infrastructure/httpSpecificationGateway'
import { specificationReferencesSlice } from '../engineering/state/specificationReferencesSlice'
import { specificationsSlice } from '../engineering/state/specificationsSlice'
import type { CostingDeps } from '../costing/application/ports'
import { createHttpOverheadRateGateway } from '../costing/infrastructure/httpOverheadRateGateway'
import { createHttpVariantCostGateway } from '../costing/infrastructure/httpVariantCostGateway'
import { overheadRatesSlice } from '../costing/state/overheadRatesSlice'
import { variantCostsSlice } from '../costing/state/variantCostsSlice'
import { createHttpActualCostGateway } from '../costing/infrastructure/httpActualCostGateway'
import { actualCostsSlice } from '../costing/state/actualCostsSlice'
import { costReportsSlice } from '../costing/state/costReportsSlice'
import { createHttpOutputReportGateway } from '../production/infrastructure/httpOutputReportGateway'
import { outputReportsSlice } from '../production/state/outputReportsSlice'
import type { PricingDeps } from '../pricing/application/ports'
import { createHttpPriceGateway } from '../pricing/infrastructure/httpPriceGateway'
import { pricesSlice } from '../pricing/state/pricesSlice'
import type { ProductionDeps } from '../production/application/ports'
import { createHttpProductionGateway } from '../production/infrastructure/httpProductionGateway'
import { productionOrdersSlice } from '../production/state/productionOrdersSlice'
import { productionRecordsSlice } from '../production/state/productionRecordsSlice'
import type { ValuationDeps } from '../valuation/application/ports'
import { createHttpValuationGateway } from '../valuation/infrastructure/httpValuationGateway'
import { valuationsSlice } from '../valuation/state/valuationsSlice'

export const rootReducer = combineSlices(
  sessionSlice,
  identitySlice,
  categoriesSlice,
  productsSlice,
  variantsSlice,
  pricesSlice,
  stockSlice,
  materialCategoriesSlice,
  materialsSlice,
  materialStockSlice,
  workCentersSlice,
  machinesSlice,
  jobFunctionsSlice,
  employeesSlice,
  resourceRatesSlice,
  specificationsSlice,
  specificationReferencesSlice,
  variantCostsSlice,
  overheadRatesSlice,
  valuationsSlice,
  productionOrdersSlice,
  productionRecordsSlice,
  actualCostsSlice,
  costReportsSlice,
  outputReportsSlice,
)

export type RootState = ReturnType<typeof rootReducer>

/** Dependências por instância de store, entregues aos thunks como `extraArgument`. */
export type StoreDeps = IdentityDeps &
  CatalogDeps &
  PricingDeps &
  InventoryDeps &
  MaterialsDeps &
  MaterialStockDeps &
  ResourcesDeps &
  EngineeringDeps &
  CostingDeps &
  ValuationDeps &
  ProductionDeps

// Cria um store novo por requisição no servidor e por sessão no navegador;
// nunca compartilhe uma instância global entre usuários.
export function makeStore(deps: Partial<StoreDeps> = {}) {
  const credentials = deps.credentials ?? createCredentialStore()
  const onUnauthorized = () => handleUnauthorized()
  const http = { baseUrl: apiBaseUrl(), credentials, onUnauthorized }
  const extra: StoreDeps = {
    credentials,
    requestScope: deps.requestScope ?? createRequestScope(),
    clock: deps.clock ?? { now: () => Date.now() },
    gateway:
      deps.gateway ??
      createHttpIdentityGateway({
        baseUrl: apiBaseUrl(),
        credentials,
        onUnauthorized,
      }),
    categoryGateway: deps.categoryGateway ?? createHttpCategoryGateway(http),
    productGateway: deps.productGateway ?? createHttpProductGateway(http),
    variantGateway: deps.variantGateway ?? createHttpVariantGateway(http),
    priceGateway: deps.priceGateway ?? createHttpPriceGateway(http),
    stockGateway: deps.stockGateway ?? createHttpStockGateway(http),
    materialCategoryGateway:
      deps.materialCategoryGateway ?? createHttpMaterialCategoryGateway(http),
    materialGateway: deps.materialGateway ?? createHttpMaterialGateway(http),
    materialStockGateway: deps.materialStockGateway ?? createHttpMaterialStockGateway(http),
    workCenterGateway: deps.workCenterGateway ?? createHttpWorkCenterGateway(http),
    machineGateway: deps.machineGateway ?? createHttpMachineGateway(http),
    jobFunctionGateway: deps.jobFunctionGateway ?? createHttpJobFunctionGateway(http),
    employeeGateway: deps.employeeGateway ?? createHttpEmployeeGateway(http),
    specificationGateway: deps.specificationGateway ?? createHttpSpecificationGateway(http),
    valuationGateway: deps.valuationGateway ?? createHttpValuationGateway(http),
    productionGateway: deps.productionGateway ?? createHttpProductionGateway(http),
    variantCostGateway: deps.variantCostGateway ?? createHttpVariantCostGateway(http),
    overheadRateGateway: deps.overheadRateGateway ?? createHttpOverheadRateGateway(http),
    actualCostGateway: deps.actualCostGateway ?? createHttpActualCostGateway(http),
    outputReportGateway: deps.outputReportGateway ?? createHttpOutputReportGateway(http),
    newIdempotencyKey: deps.newIdempotencyKey ?? (() => crypto.randomUUID()),
  }

  const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) => getDefaultMiddleware({ thunk: { extraArgument: extra } }),
    // O token fica fora do estado; ainda assim, sem DevTools em produção.
    devTools: process.env.NODE_ENV !== 'production',
  })

  // 401 numa requisição autenticada: tenta renovar pelo cookie de refresh (ADR-014); se o
  // servidor recusar, a sessão termina como revogada.
  async function handleUnauthorized() {
    return (await store.dispatch(renewSession({ reason: 'revoked' }))) === 'renewed'
  }

  return store
}

export type AppStore = ReturnType<typeof makeStore>
export type AppDispatch = AppStore['dispatch']
