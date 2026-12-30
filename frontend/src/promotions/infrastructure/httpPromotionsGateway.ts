import { createAuthorizedClient } from '../../api/client'
import type { components, paths as PromotionsPaths } from '../../api/generated/promotions'
import { isAmount } from '../../catalog/domain/money'
import {
  COMMON_ERRORS,
  guard,
  isInt,
  isRecord,
  isText,
  parsed,
  type StatusMap,
} from '../../content/infrastructure/contentHttp'
import type { CredentialStore } from '../../identity/application/ports'
import type { PromotionsGateway } from '../application/ports'
import type { Coupon, CouponInput, CouponStatus, DiscountType } from '../domain/coupon'

export interface HttpPromotionsGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

const COUPONS = '/api/v1/admin/coupons' as const
const COUPON = `${COUPONS}/{coupon_id}` as const

const LIST: StatusMap = { ...COMMON_ERRORS, 422: 'validation' }
// `400`: identificador malformado no endereço.
const ITEM: StatusMap = { ...COMMON_ERRORS, 400: 'not_found', 404: 'not_found' }
const CREATE: StatusMap = { ...LIST, 409: 'conflict' }
const SAVE: StatusMap = { ...ITEM, ...CREATE }

const STATUSES: ReadonlySet<unknown> = new Set<CouponStatus>([
  'draft',
  'active',
  'inactive',
  'archived',
])
const TYPES: ReadonlySet<unknown> = new Set<DiscountType>(['percentage', 'fixed_brl'])

const isOptionalInt = (value: unknown): value is number | null | undefined =>
  value === null || value === undefined || isInt(value)

function parseCoupon(data: unknown): Coupon | null {
  if (!isRecord(data)) return null
  const { id, code, status, priority } = data
  const { discount_type: discountType, discount_value: discountValue } = data
  const { starts_at: startsAt, expires_at: expiresAt } = data
  const { usage_limit: usageLimit, per_customer_limit: perCustomerLimit } = data
  const { redemption_count: redemptionCount } = data
  if (!isText(id) || !isText(code) || !STATUSES.has(status) || !TYPES.has(discountType)) return null
  if (!isAmount(discountValue) || !isInt(priority) || !isInt(redemptionCount)) return null
  if (!isOptionalInt(startsAt) || !isOptionalInt(expiresAt)) return null
  if (!isOptionalInt(usageLimit) || !isOptionalInt(perCustomerLimit)) return null
  return {
    id,
    code,
    discountType: discountType as DiscountType,
    discountValue,
    startsAt: startsAt ?? null,
    expiresAt: expiresAt ?? null,
    usageLimit: usageLimit ?? null,
    perCustomerLimit: perCustomerLimit ?? null,
    priority,
    status: status as CouponStatus,
    redemptionCount,
  }
}

function parseCoupons(data: unknown): Coupon[] | null {
  if (!Array.isArray(data)) return null
  const coupons = data.map(parseCoupon)
  return coupons.every((coupon) => coupon !== null) ? (coupons as Coupon[]) : null
}

const couponBody = (input: CouponInput): components['schemas']['CouponInput'] => ({
  code: input.code,
  discount_type: input.discountType,
  discount_value: input.discountValue,
  starts_at: input.startsAt,
  expires_at: input.expiresAt,
  usage_limit: input.usageLimit,
  per_customer_limit: input.perCustomerLimit,
  priority: input.priority,
  status: input.status,
})

/** Gateway dos cupons sobre o cliente tipado autenticado; nada é registrado em log. */
export function createHttpPromotionsGateway(
  options: HttpPromotionsGatewayOptions,
): PromotionsGateway {
  const client = createAuthorizedClient<PromotionsPaths>(options)
  const byId = (id: string) => ({ params: { path: { coupon_id: id } } })

  return {
    listCoupons: (query, signal) =>
      guard(async () =>
        parsed(
          await client.GET(COUPONS, { params: { query: { ...query } }, signal }),
          200,
          parseCoupons,
          LIST,
        ),
      ),
    getCoupon: (id, signal) =>
      guard(async () =>
        parsed(await client.GET(COUPON, { ...byId(id), signal }), 200, parseCoupon, ITEM),
      ),
    createCoupon: (input) =>
      guard(async () =>
        parsed(await client.POST(COUPONS, { body: couponBody(input) }), 201, parseCoupon, CREATE),
      ),
    saveCoupon: (id, input) =>
      guard(async () =>
        parsed(
          await client.PUT(COUPON, { ...byId(id), body: couponBody(input) }),
          200,
          parseCoupon,
          SAVE,
        ),
      ),
    archiveCoupon: (id) =>
      guard(async () => parsed(await client.DELETE(COUPON, byId(id)), 200, parseCoupon, ITEM)),
  }
}
