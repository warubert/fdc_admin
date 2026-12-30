import { combineSlices, configureStore } from '@reduxjs/toolkit'
import { apiBaseUrl } from '../api/client'
import type { CatalogDeps } from '../catalog/application/ports'
import { createHttpCategoryGateway } from '../catalog/infrastructure/httpCategoryGateway'
import { createHttpProductGateway } from '../catalog/infrastructure/httpProductGateway'
import { createHttpVariantGateway } from '../catalog/infrastructure/httpVariantGateway'
import { createHttpVariantCostGateway } from '../catalog/infrastructure/httpVariantCostGateway'
import { createHttpVariantPhotoGateway } from '../catalog/infrastructure/httpVariantPhotoGateway'
import { categoriesSlice } from '../catalog/state/categoriesSlice'
import { productsSlice } from '../catalog/state/productsSlice'
import { variantsSlice } from '../catalog/state/variantsSlice'
import type { ContentDeps } from '../content/application/ports'
import { createHttpContentGateway } from '../content/infrastructure/httpContentGateway'
import { contentSlice } from '../content/state/contentSlice'
import type { MaterialsDeps } from '../materials/application/ports'
import { createHttpMaterialCategoryGateway } from '../materials/infrastructure/httpMaterialCategoryGateway'
import { createHttpMaterialGateway } from '../materials/infrastructure/httpMaterialGateway'
import { materialCategoriesSlice } from '../materials/state/materialCategoriesSlice'
import { materialsSlice } from '../materials/state/materialsSlice'
import type { EntityPhotoDeps } from '../media/application/ports'
import {
  createHttpMaterialPhotoGateway,
  createHttpProductPhotoGateway,
} from '../media/infrastructure/httpEntityPhotoGateway'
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
import type { NotificationsDeps } from '../notifications/application/ports'
import { createHttpNotificationsGateway } from '../notifications/infrastructure/httpNotificationsGateway'
import { notificationsSlice } from '../notifications/state/notificationsSlice'
import type { OrdersDeps } from '../orders/application/ports'
import { createHttpOrdersGateway } from '../orders/infrastructure/httpOrdersGateway'
import { ordersSlice } from '../orders/state/ordersSlice'
import type { PromotionsDeps } from '../promotions/application/ports'
import { createHttpPromotionsGateway } from '../promotions/infrastructure/httpPromotionsGateway'
import { promotionsSlice } from '../promotions/state/promotionsSlice'
import type { SalesMetricsDeps } from '../salesMetrics/application/ports'
import { createHttpSalesMetricsGateway } from '../salesMetrics/infrastructure/httpSalesMetricsGateway'
import { salesMetricsSlice } from '../salesMetrics/state/salesMetricsSlice'
import type { ShippingDeps } from '../shipping/application/ports'
import { createHttpShippingGateway } from '../shipping/infrastructure/httpShippingGateway'
import { shippingSlice } from '../shipping/state/shippingSlice'
import type { StorefrontDeps } from '../storefront/application/ports'
import { createHttpStorefrontGateway } from '../storefront/infrastructure/httpStorefrontGateway'
import { storefrontSlice } from '../storefront/state/storefrontSlice'
import type { TeamDeps } from '../team/application/ports'
import { createHttpTeamGateway } from '../team/infrastructure/httpTeamGateway'
import { teamSlice } from '../team/state/teamSlice'

export const rootReducer = combineSlices(
  sessionSlice,
  identitySlice,
  categoriesSlice,
  productsSlice,
  variantsSlice,
  stockSlice,
  materialCategoriesSlice,
  materialsSlice,
  materialStockSlice,
  teamSlice,
  storefrontSlice,
  contentSlice,
  shippingSlice,
  ordersSlice,
  notificationsSlice,
  salesMetricsSlice,
  promotionsSlice,
)

export type RootState = ReturnType<typeof rootReducer>

/** Dependências por instância de store, entregues aos thunks como `extraArgument`. */
export type StoreDeps = IdentityDeps &
  CatalogDeps &
  InventoryDeps &
  MaterialsDeps &
  MaterialStockDeps &
  EntityPhotoDeps &
  TeamDeps &
  StorefrontDeps &
  ContentDeps &
  ShippingDeps &
  OrdersDeps &
  NotificationsDeps &
  SalesMetricsDeps &
  PromotionsDeps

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
    variantCostGateway: deps.variantCostGateway ?? createHttpVariantCostGateway(http),
    variantPhotoGateway: deps.variantPhotoGateway ?? createHttpVariantPhotoGateway(http),
    objectUrls: deps.objectUrls ?? {
      create: (blob) => URL.createObjectURL(blob),
      revoke: (url) => URL.revokeObjectURL(url),
    },
    photoGateways: deps.photoGateways ?? {
      product: createHttpProductPhotoGateway(http),
      material: createHttpMaterialPhotoGateway(http),
    },
    stockGateway: deps.stockGateway ?? createHttpStockGateway(http),
    materialCategoryGateway:
      deps.materialCategoryGateway ?? createHttpMaterialCategoryGateway(http),
    materialGateway: deps.materialGateway ?? createHttpMaterialGateway(http),
    materialStockGateway: deps.materialStockGateway ?? createHttpMaterialStockGateway(http),
    teamGateway: deps.teamGateway ?? createHttpTeamGateway(http),
    storefrontGateway: deps.storefrontGateway ?? createHttpStorefrontGateway(http),
    contentGateway: deps.contentGateway ?? createHttpContentGateway(http),
    shippingGateway: deps.shippingGateway ?? createHttpShippingGateway(http),
    ordersGateway: deps.ordersGateway ?? createHttpOrdersGateway(http),
    notificationsGateway: deps.notificationsGateway ?? createHttpNotificationsGateway(http),
    salesMetricsGateway: deps.salesMetricsGateway ?? createHttpSalesMetricsGateway(http),
    promotionsGateway: deps.promotionsGateway ?? createHttpPromotionsGateway(http),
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
