import { createSelector } from '@reduxjs/toolkit'
import { hasPermission } from '../../identity/domain/identity'
import { STORE_TIME_ZONE } from '../../shared/domain/storeTime'
import { selectActiveMembership } from '../../identity/state/selectors'
import type { IdentityRootState } from '../../identity/state/types'
import type { StorefrontState } from './storefrontSlice'

/** Parte do estado raiz que a vitrine conhece. */
export interface StorefrontRootState extends IdentityRootState {
  storefront: StorefrontState
}

const CONTENT_READ = 'storefront.content.read'
const CONTENT_MANAGE = 'storefront.content.manage'
const SETTINGS_MANAGE = 'storefront.settings.manage'

/** Orienta a interface; a decisão final é do backend. */
export const selectCanReadStorefront = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, CONTENT_READ) : false,
)

export const selectCanManageStorefront = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, CONTENT_MANAGE) : false,
)

/** Estado de publicação do produto pedido; `null` se o guardado é de outro. */
export const selectProductPublication = (state: StorefrontRootState, productId: string) =>
  state.storefront.publication.productId === productId ? state.storefront.publication : null

export const selectPublishedProducts = (state: StorefrontRootState) => state.storefront.published

export const selectCanManageContent = selectCanManageStorefront

export const selectCanManageStorefrontSettings = createSelector(
  [selectActiveMembership],
  (membership) => (membership ? hasPermission(membership, SETTINGS_MANAGE) : false),
)

/** Fuso das configurações da vitrine; até carregar (ou em falha), o padrão da loja. */
export const selectStoreTimeZone = (state: StorefrontRootState) =>
  state.storefront.settings.data?.timezone ?? STORE_TIME_ZONE

export const selectStorefrontSettings = (state: StorefrontRootState) => state.storefront.settings
export const selectDomains = (state: StorefrontRootState) => state.storefront.domains
export const selectCollections = (state: StorefrontRootState) => state.storefront.collections
export const selectCollection = (state: StorefrontRootState, id: string) =>
  state.storefront.collection.id === id ? state.storefront.collection : null
export const selectHomepage = (state: StorefrontRootState) => state.storefront.homepage
export const selectCollectionOptions = (state: StorefrontRootState) =>
  state.storefront.collectionOptions
export const selectProductNames = (state: StorefrontRootState) => state.storefront.productNames
