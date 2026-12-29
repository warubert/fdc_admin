import { createSelector } from '@reduxjs/toolkit'
import { hasPermission } from '../../identity/domain/identity'
import { selectActiveMembership } from '../../identity/state/selectors'
import type { IdentityRootState } from '../../identity/state/types'
import type { StorefrontState } from './storefrontSlice'

/** Parte do estado raiz que a vitrine conhece. */
export interface StorefrontRootState extends IdentityRootState {
  storefront: StorefrontState
}

const CONTENT_READ = 'storefront.content.read'
const CONTENT_MANAGE = 'storefront.content.manage'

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
