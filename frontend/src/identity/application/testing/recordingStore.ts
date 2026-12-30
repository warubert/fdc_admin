// Apenas para testes: store com as dependências informadas que registra cada ação despachada.
import { configureStore, type Middleware, type UnknownAction } from '@reduxjs/toolkit'
import { rootReducer, type StoreDeps } from '../../../store/store'
import { createCredentialStore, createRequestScope } from '../credentials'
import { createFakeContentGateway } from '../../../content/application/testing/fakeContentGateway'
import { createFakeCategoryGateway } from '../../../catalog/application/testing/fakeCategoryGateway'
import { createFakeProductGateway } from '../../../catalog/application/testing/fakeProductGateway'
import { createFakeVariantGateway } from '../../../catalog/application/testing/fakeVariantGateway'
import { createFakeVariantCostGateway } from '../../../catalog/application/testing/fakeVariantCostGateway'
import {
  createFakeObjectUrls,
  createFakeVariantPhotoGateway,
} from '../../../catalog/application/testing/fakeVariantPhotoGateway'
import { createFakePhotoGateways } from '../../../media/application/testing/fakeEntityPhotoGateway'
import { createFakeStockGateway } from '../../../inventory/application/testing/fakeStockGateway'
import { createFakeMaterialCategoryGateway } from '../../../materials/application/testing/fakeMaterialCategoryGateway'
import { createFakeMaterialGateway } from '../../../materials/application/testing/fakeMaterialGateway'
import { createFakeMaterialStockGateway } from '../../../materialStock/application/testing/fakeMaterialStockGateway'
import { createFakeNotificationsGateway } from '../../../notifications/application/testing/fakeNotificationsGateway'
import { createFakeOrdersGateway } from '../../../orders/application/testing/fakeOrdersGateway'
import { createFakePromotionsGateway } from '../../../promotions/application/testing/fakePromotionsGateway'
import { createFakeSalesMetricsGateway } from '../../../salesMetrics/application/testing/fakeSalesMetricsGateway'
import { createFakeShippingGateway } from '../../../shipping/application/testing/fakeShippingGateway'
import { createFakeStorefrontGateway } from '../../../storefront/application/testing/fakeStorefrontGateway'
import { createFakeTeamGateway } from '../../../team/application/testing/fakeTeamGateway'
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
    variantCostGateway: createFakeVariantCostGateway(),
    variantPhotoGateway: createFakeVariantPhotoGateway(),
    objectUrls: createFakeObjectUrls(),
    photoGateways: createFakePhotoGateways(),
    stockGateway: createFakeStockGateway(),
    materialCategoryGateway: createFakeMaterialCategoryGateway(),
    materialGateway: createFakeMaterialGateway(),
    materialStockGateway: createFakeMaterialStockGateway(),
    teamGateway: createFakeTeamGateway(),
    storefrontGateway: createFakeStorefrontGateway(),
    contentGateway: createFakeContentGateway(),
    shippingGateway: createFakeShippingGateway(),
    ordersGateway: createFakeOrdersGateway(),
    notificationsGateway: createFakeNotificationsGateway(),
    salesMetricsGateway: createFakeSalesMetricsGateway(),
    promotionsGateway: createFakePromotionsGateway(),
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
