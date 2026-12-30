import { isBeyondOffsetLimit, pageOffset } from '../../catalog/domain/listPagination'
import { gatewayThunks } from '../../shared/application/gatewayThunk'
import type { Coupon, CouponError, CouponInput, CouponStatus } from '../domain/coupon'
import type { PromotionsDeps } from './ports'

const promotionsThunk = gatewayThunks<PromotionsDeps, CouponError>()

export const COUPON_PAGE_SIZE = 25

export const loadCoupons = promotionsThunk<Coupon[], { status?: CouponStatus; page: number }>(
  'promotions/loadCoupons',
  async (extra, { status, page }) => {
    // O servidor recusaria o deslocamento: a tela mostra o fim da lista.
    if (isBeyondOffsetLimit(page, COUPON_PAGE_SIZE)) return { ok: true, value: [] }
    return extra.promotionsGateway.listCoupons(
      { status, limit: COUPON_PAGE_SIZE, offset: pageOffset(page, COUPON_PAGE_SIZE) },
      extra.requestScope.signal(),
    )
  },
)

export const loadCoupon = promotionsThunk<Coupon, { id: string }>(
  'promotions/loadCoupon',
  (extra, { id }) => extra.promotionsGateway.getCoupon(id, extra.requestScope.signal()),
)

export const createCoupon = promotionsThunk<Coupon, CouponInput>(
  'promotions/createCoupon',
  (extra, input) => extra.promotionsGateway.createCoupon(input),
)

/** `404`: o cupom foi arquivado em outra sessão; é relido para a tela virar só leitura. */
export const saveCoupon = promotionsThunk<Coupon, { id: string; input: CouponInput }>(
  'promotions/saveCoupon',
  async (extra, { id, input }, dispatch) => {
    const result = await extra.promotionsGateway.saveCoupon(id, input)
    if (!result.ok && result.error.kind === 'not_found') await dispatch(loadCoupon({ id }))
    return result
  },
)

export const archiveCoupon = promotionsThunk<Coupon, { id: string }>(
  'promotions/archiveCoupon',
  (extra, { id }) => extra.promotionsGateway.archiveCoupon(id),
)

/** Instante atual, em segundos, pelo relógio injetado. */
export const currentSeconds =
  () => (_dispatch: unknown, _getState: unknown, extra: Pick<PromotionsDeps, 'clock'>) =>
    Math.floor(extra.clock.now() / 1000)
