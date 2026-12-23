// Apenas para testes: store com as dependências informadas que registra cada ação despachada.
import { configureStore, type Middleware, type UnknownAction } from '@reduxjs/toolkit'
import { rootReducer, type StoreDeps } from '../../../store/store'
import { createCredentialStore, createRequestScope } from '../credentials'
import { createFakeCategoryGateway } from '../../../catalog/application/testing/fakeCategoryGateway'
import { createFakeProductGateway } from '../../../catalog/application/testing/fakeProductGateway'
import { createFakeVariantGateway } from '../../../catalog/application/testing/fakeVariantGateway'
import { createFakePriceGateway } from '../../../pricing/application/testing/fakePriceGateway'
import { createFakeStockGateway } from '../../../inventory/application/testing/fakeStockGateway'
import { createFakeMaterialCategoryGateway } from '../../../materials/application/testing/fakeMaterialCategoryGateway'
import { createFakeMaterialGateway } from '../../../materials/application/testing/fakeMaterialGateway'
import { createFakeMaterialStockGateway } from '../../../materialStock/application/testing/fakeMaterialStockGateway'
import {
  createFakeEmployeeGateway,
  createFakeJobFunctionGateway,
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
} from '../../../resources/application/testing/fakeResourceGateways'
import { createFakeOverheadRateGateway } from '../../../costing/application/testing/fakeOverheadRateGateway'
import { createFakeVariantCostGateway } from '../../../costing/application/testing/fakeVariantCostGateway'
import { createFakeActualCostGateway } from '../../../costing/application/testing/fakeActualCostGateway'
import { createFakeOutputReportGateway } from '../../../production/application/testing/fakeOutputReportGateway'
import { createFakeSpecificationGateway } from '../../../engineering/application/testing/fakeSpecificationGateway'
import { createFakeProductionGateway } from '../../../production/application/testing/fakeProductionGateway'
import { createFakeValuationGateway } from '../../../valuation/application/testing/fakeValuationGateway'
import { createFakeIdentityGateway } from './fakeIdentityGateway'

/** Gerador determinístico de chaves de idempotência para testes: `key-1`, `key-2`… */
export function sequentialKeys(prefix = 'key') {
  let count = 0
  return () => `${prefix}-${++count}`
}

export const NOW = 1_800_000_000_000

export function createRecordingStore(overrides: Partial<StoreDeps> = {}) {
  const deps: StoreDeps = {
    gateway: createFakeIdentityGateway(),
    credentials: createCredentialStore(),
    requestScope: createRequestScope(),
    clock: { now: () => NOW },
    categoryGateway: createFakeCategoryGateway(),
    productGateway: createFakeProductGateway(),
    variantGateway: createFakeVariantGateway(),
    priceGateway: createFakePriceGateway(),
    stockGateway: createFakeStockGateway(),
    materialCategoryGateway: createFakeMaterialCategoryGateway(),
    materialGateway: createFakeMaterialGateway(),
    materialStockGateway: createFakeMaterialStockGateway(),
    workCenterGateway: createFakeWorkCenterGateway(),
    machineGateway: createFakeMachineGateway(),
    jobFunctionGateway: createFakeJobFunctionGateway(),
    employeeGateway: createFakeEmployeeGateway(),
    specificationGateway: createFakeSpecificationGateway(),
    valuationGateway: createFakeValuationGateway(),
    productionGateway: createFakeProductionGateway(),
    variantCostGateway: createFakeVariantCostGateway(),
    overheadRateGateway: createFakeOverheadRateGateway(),
    actualCostGateway: createFakeActualCostGateway(),
    outputReportGateway: createFakeOutputReportGateway(),
    newIdempotencyKey: sequentialKeys(),
    ...overrides,
  }
  const actions: UnknownAction[] = []
  const recorder: Middleware = () => (next) => (action) => {
    actions.push(action as UnknownAction)
    return next(action)
  }
  const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ thunk: { extraArgument: deps } }).concat(recorder),
  })
  return { store, deps, actions, types: () => actions.map((action) => action.type) }
}

/** Aguarda as promessas pendentes (timers reais). */
export const flushPromises = () => new Promise<void>((resolve) => setTimeout(resolve, 0))
