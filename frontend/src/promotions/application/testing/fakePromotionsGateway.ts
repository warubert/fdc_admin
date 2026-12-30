// Apenas para testes: gateway de cupons com respostas programáveis e registro de chamadas.
import { createFake, type FakeControls } from '../../../test/fakeGateway'
import type { Coupon, CouponError } from '../../domain/coupon'
import type { CouponResult, PromotionsGateway } from '../ports'

export const COUPON_ID = '44444444-4444-4444-8444-444444444444'
/** 28/12/2026 23:37:58 em America/Sao_Paulo. */
export const COUPON_NOW = 1_798_511_878

export const couponOk = <T>(value: T): CouponResult<T> => ({ ok: true, value })
export const couponFail = (
  kind: CouponError['kind'],
  extra: Partial<CouponError> = {},
): CouponResult<never> => ({ ok: false, error: { kind, ...extra } })

export function coupon(overrides: Partial<Coupon> = {}): Coupon {
  return {
    id: COUPON_ID,
    code: 'BEMVINDO10',
    discountType: 'percentage',
    discountValue: '10.00',
    startsAt: null,
    expiresAt: null,
    usageLimit: null,
    perCustomerLimit: null,
    priority: 0,
    status: 'active',
    redemptionCount: 0,
    ...overrides,
  }
}

export type FakePromotionsGateway = PromotionsGateway & FakeControls<PromotionsGateway>

export const createFakePromotionsGateway = (): FakePromotionsGateway =>
  createFake<PromotionsGateway>({
    listCoupons: couponOk([]),
    getCoupon: couponOk(coupon()),
    createCoupon: couponOk(coupon()),
    saveCoupon: couponOk(coupon()),
    archiveCoupon: couponOk(coupon({ status: 'archived' })),
  })
