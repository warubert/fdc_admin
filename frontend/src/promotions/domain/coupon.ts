// Cupons (ADR-010, ADR-032). Sem dependência de React, Next, Redux ou HTTP.
import type { CatalogErrorKind } from '../../catalog/domain/category'
import { isZeroAmount, toPriceInputValue } from '../../catalog/domain/money'
import { parseDecimalInput } from '../../shared/domain/decimalInput'
import { storeLocalToUnixSeconds, unixToStoreLocalInput } from '../../shared/domain/storeTime'

export type DiscountType = 'percentage' | 'fixed_brl'
/** Situações que a pessoa escolhe; `archived` só pelo arquivamento. */
export type EditableStatus = 'draft' | 'active' | 'inactive'
export type CouponStatus = EditableStatus | 'archived'

/** Corpo completo: o `PUT` substitui tudo. */
export interface CouponInput {
  readonly code: string
  readonly discountType: DiscountType
  /** Texto decimal exato. */
  readonly discountValue: string
  /** Unix, em segundos; o cupom vale do início (inclusive) ao fim (exclusive). */
  readonly startsAt: number | null
  readonly expiresAt: number | null
  readonly usageLimit: number | null
  readonly perCustomerLimit: number | null
  /** Sem efeito na loja (ADR-032) e fora da tela; preservada ao editar. */
  readonly priority: number
  readonly status: EditableStatus
}

export interface Coupon extends Omit<CouponInput, 'status'> {
  readonly id: string
  readonly status: CouponStatus
  /** Não conta usos devolvidos por pedido cancelado ou vencido (ADR-034). */
  readonly redemptionCount: number
}

export interface CouponError {
  readonly kind: CatalogErrorKind
  readonly retryAfterSeconds?: number
  /** Instante (ms) até o qual os envios ficam bloqueados por um `429`. */
  readonly retryUntil?: number
}

export interface CouponDraft {
  code: string
  discountType: DiscountType
  discountValue: string
  /** Valor de `datetime-local` no fuso da loja. */
  startsAt: string
  expiresAt: string
  usageLimit: string
  perCustomerLimit: string
  status: EditableStatus
}

export type CouponErrors = Partial<Record<keyof CouponDraft, string>>

export const MAX_CODE_LENGTH = 64
const MAX_LIMIT = 2_147_483_647
const DECIMAL = { maxFractionDigits: 2, dotThreeDigits: 'thousands' } as const

export const emptyCouponDraft = (): CouponDraft => ({
  code: '',
  discountType: 'percentage',
  discountValue: '',
  startsAt: '',
  expiresAt: '',
  usageLimit: '',
  perCustomerLimit: '',
  status: 'draft',
})

const localText = (seconds: number | null, timeZone: string) =>
  seconds === null ? '' : unixToStoreLocalInput(seconds, timeZone).replace(/:00$/, '')

export const couponDraftFrom = (coupon: Coupon, timeZone: string): CouponDraft => ({
  code: coupon.code,
  discountType: coupon.discountType,
  discountValue: toPriceInputValue(coupon.discountValue),
  startsAt: localText(coupon.startsAt, timeZone),
  expiresAt: localText(coupon.expiresAt, timeZone),
  usageLimit: coupon.usageLimit?.toString() ?? '',
  perCustomerLimit: coupon.perCustomerLimit?.toString() ?? '',
  status: coupon.status === 'archived' ? 'inactive' : coupon.status,
})

/** Como o servidor guarda: aparado e em maiúsculas ASCII. */
export const normalizeCouponCode = (code: string): string =>
  code.trim().replace(/[a-z]/g, (letter) => letter.toUpperCase())

function codeError(code: string): string | undefined {
  const text = code.trim()
  if (!text) return 'Informe o código.'
  if (!/^[A-Za-z0-9_-]+$/.test(text)) {
    return 'Use só letras sem acento, números, hífen e sublinhado.'
  }
  return text.length > MAX_CODE_LENGTH ? `Use no máximo ${MAX_CODE_LENGTH} caracteres.` : undefined
}

/** Comparação por texto: nada passa por ponto flutuante. */
function isAboveHundred(amount: string): boolean {
  const [integer, fraction = ''] = amount.split('.')
  return integer.length > 3 || (integer.length === 3 && (integer > '100' || /[1-9]/.test(fraction)))
}

function valueError({ discountType, discountValue }: CouponDraft): string | undefined {
  const parsed = parseDecimalInput(discountValue, DECIMAL)
  if (!parsed.ok) {
    if (parsed.error === 'required') return 'Informe o valor.'
    if (parsed.error === 'negative') return 'O valor deve ser maior que zero.'
    if (parsed.error === 'too_many_decimals') return 'Use até duas casas decimais.'
    if (parsed.error === 'too_large') return 'O valor é grande demais.'
    return 'Use um valor válido, como 10 ou 12,50.'
  }
  if (isZeroAmount(parsed.amount)) return 'O valor deve ser maior que zero.'
  if (discountType === 'percentage' && isAboveHundred(parsed.amount)) {
    return 'A porcentagem vai até 100.'
  }
  return undefined
}

function limitError(text: string): string | undefined {
  const digits = text.trim().replace(/^0+(?=\d)/, '')
  if (!digits) return undefined
  if (!/^\d+$/.test(digits) || digits === '0') return 'Use um número inteiro a partir de 1.'
  return Number(digits) > MAX_LIMIT ? `Use no máximo ${MAX_LIMIT}.` : undefined
}

/**
 * Instante do campo. Se o texto é o do cupom salvo, vale o instante salvo: na hora repetida do fim
 * do horário de verão, o texto sozinho não diz qual das duas é.
 */
function instant(text: string, timeZone: string, saved: number | null = null): number | null {
  if (saved !== null && text === localText(saved, timeZone)) return saved
  return storeLocalToUnixSeconds(text, timeZone)
}

export function validateCouponDraft(
  draft: CouponDraft,
  timeZone: string,
  saved?: Coupon,
): CouponErrors {
  const startsAt = instant(draft.startsAt, timeZone, saved?.startsAt)
  const expiresAt = instant(draft.expiresAt, timeZone, saved?.expiresAt)
  const dateError = (text: string, seconds: number | null) =>
    text && seconds === null ? 'Data inválida.' : undefined
  const inverted = startsAt !== null && expiresAt !== null && expiresAt <= startsAt
  const errors: CouponErrors = {
    code: codeError(draft.code),
    discountValue: valueError(draft),
    startsAt: dateError(draft.startsAt, startsAt),
    expiresAt: inverted
      ? 'O fim deve ser depois do início.'
      : dateError(draft.expiresAt, expiresAt),
    usageLimit: limitError(draft.usageLimit),
    perCustomerLimit: limitError(draft.perCustomerLimit),
  }
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message))
}

/** Corpo do envio, a partir de um rascunho válido; `saved` traz o que a tela não mostra. */
export function toCouponInput(draft: CouponDraft, timeZone: string, saved?: Coupon): CouponInput {
  const value = parseDecimalInput(draft.discountValue, DECIMAL)
  const limit = (text: string) => (text.trim() ? Number(text.trim()) : null)
  return {
    code: normalizeCouponCode(draft.code),
    discountType: draft.discountType,
    discountValue: value.ok ? value.amount : '',
    startsAt: instant(draft.startsAt, timeZone, saved?.startsAt),
    expiresAt: instant(draft.expiresAt, timeZone, saved?.expiresAt),
    usageLimit: limit(draft.usageLimit),
    perCustomerLimit: limit(draft.perCustomerLimit),
    priority: saved?.priority ?? 0,
    status: draft.status,
  }
}
