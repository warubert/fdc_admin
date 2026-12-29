import { createSelector } from '@reduxjs/toolkit'
import { hasPermission } from '../../identity/domain/identity'
import { selectActiveMembership } from '../../identity/state/selectors'
import type { IdentityRootState } from '../../identity/state/types'
import type { ShippingState } from './shippingSlice'

/** Parte do estado raiz que o frete conhece. */
export interface ShippingRootState extends IdentityRootState {
  shipping: ShippingState
}

const SHIPPING_READ = 'shipping.read'
const SHIPPING_MANAGE = 'shipping.manage'

/** Orienta a interface; a decisão final é do backend. */
export const selectCanReadShipping = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, SHIPPING_READ) : false,
)

export const selectCanManageShipping = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, SHIPPING_MANAGE) : false,
)

export const selectShippingSettings = (state: ShippingRootState) => state.shipping.settings
