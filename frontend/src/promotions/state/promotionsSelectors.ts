import { createSelector } from '@reduxjs/toolkit'
import { hasPermission } from '../../identity/domain/identity'
import { selectActiveMembership } from '../../identity/state/selectors'
import type { IdentityRootState } from '../../identity/state/types'
import type { PromotionsState } from './promotionsSlice'

/** Parte do estado raiz que os cupons conhecem. */
export interface PromotionsRootState extends IdentityRootState {
  promotions: PromotionsState
}

/** Orienta a interface; a decisão final é do backend. */
export const selectCanReadCoupons = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, 'promotions.read') : false,
)

export const selectCanManageCoupons = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, 'promotions.manage') : false,
)

export const selectCoupons = (state: PromotionsRootState) => state.promotions.list

/** `null` se o cupom guardado é outro. */
export const selectCoupon = (state: PromotionsRootState, id: string) =>
  state.promotions.coupon.id === id ? state.promotions.coupon.data : null
