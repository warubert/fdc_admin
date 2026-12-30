// Textos calculados do cupom. A API só conhece a situação gravada: "Programado", "Vencido" e
// "Esgotado" existem apenas na tela.
import { formatBrl } from '../../catalog/domain/money'
import { formatStoreUnix } from '../../shared/domain/storeTime'
import type { Coupon, CouponStatus } from './coupon'

export const COUPON_STATUS_LABELS: Record<CouponStatus, string> = {
  draft: 'Rascunho',
  active: 'Ativo',
  inactive: 'Inativo',
  archived: 'Arquivado',
}

/** `"10.00"` → `"10%"`; `"12.50"` → `"12,5%"`; valor fixo em reais. */
export function formatDiscount({ discountType, discountValue }: Coupon): string {
  if (discountType === 'fixed_brl') return formatBrl(discountValue)
  const [integer, fraction = ''] = discountValue.split('.')
  const cents = fraction.replace(/0+$/, '')
  return `${cents ? `${integer},${cents}` : integer}%`
}

export const formatUses = ({ redemptionCount, usageLimit }: Coupon): string =>
  usageLimit === null ? String(redemptionCount) : `${redemptionCount} de ${usageLimit}`

/** Mesma ordem e mesmos limites da regra do servidor: início inclusivo, fim exclusivo. */
export function situationLabel(coupon: Coupon, nowSeconds: number): string {
  const { status, startsAt, expiresAt, usageLimit, redemptionCount } = coupon
  if (status === 'active') {
    if (startsAt !== null && nowSeconds < startsAt) return 'Programado'
    if (expiresAt !== null && nowSeconds >= expiresAt) return 'Vencido'
    if (usageLimit !== null && redemptionCount >= usageLimit) return 'Esgotado'
  }
  return COUPON_STATUS_LABELS[status]
}

export function formatValidity({ startsAt, expiresAt }: Coupon, timeZone: string): string {
  const start = startsAt === null ? null : formatStoreUnix(startsAt, timeZone)
  const end = expiresAt === null ? null : formatStoreUnix(expiresAt, timeZone)
  if (start && end) return `De ${start} a ${end}`
  if (start) return `A partir de ${start}`
  return end ? `Até ${end}` : 'Sem prazo'
}
