import type { Clock, RequestScope } from '../../identity/application/ports'
import type { Coupon, CouponError, CouponInput, CouponStatus } from '../domain/coupon'

export type CouponResult<T> = { ok: true; value: T } | { ok: false; error: CouponError }

export interface CouponQuery {
  readonly status?: CouponStatus
  readonly limit: number
  readonly offset: number
}

/**
 * Porta dos cupons (openapi-admin-promotions.yaml). Nunca lança para respostas HTTP ou rede; só as
 * consultas são repetidas após renovar a sessão.
 */
export interface PromotionsGateway {
  listCoupons(query: CouponQuery, signal?: AbortSignal): Promise<CouponResult<Coupon[]>>
  getCoupon(id: string, signal?: AbortSignal): Promise<CouponResult<Coupon>>
  /** Sem chave de idempotência: nunca repetido. */
  createCoupon(input: CouponInput): Promise<CouponResult<Coupon>>
  /** Substitui tudo. */
  saveCoupon(id: string, input: CouponInput): Promise<CouponResult<Coupon>>
  /** Não apaga nem libera o código; o cupom deixa de ser editável. */
  archiveCoupon(id: string): Promise<CouponResult<Coupon>>
}

export interface PromotionsDeps {
  promotionsGateway: PromotionsGateway
  requestScope: RequestScope
  clock: Clock
}
