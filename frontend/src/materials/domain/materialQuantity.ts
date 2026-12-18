// Analisador de quantidade de material (até seis casas), antecipado da etapa 9. Só texto: sem
// converter para número nem formatadores numéricos (Princípio V). Não é usado em tela ainda.
import { parseDecimalInput, type DecimalInputOptions } from '../../shared/domain/decimalInput'

export type MaterialQuantityError =
  'required' | 'invalid' | 'negative' | 'zero' | 'too_many_decimals' | 'too_large' | 'ambiguous_dot'

export type MaterialQuantityResult =
  | { readonly ok: true; readonly quantity: string }
  | { readonly ok: false; readonly error: MaterialQuantityError }

export interface MaterialQuantityOptions {
  /** `positive`: só valores maiores que zero; `signed`: aceita "+" e "-" (ajustes). */
  readonly sign: 'positive' | 'signed'
}

export const MATERIAL_QUANTITY_PATTERN = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]{1,6})?$/

// "1.234" é ambíguo (milhar ou decimal) e é recusado, como no custo unitário.
const OPTIONS: DecimalInputOptions = { maxFractionDigits: 6, dotThreeDigits: 'ambiguous' }
const ZERO = /^0(\.0+)?$/

const fail = (error: MaterialQuantityError): MaterialQuantityResult => ({ ok: false, error })

export function parseMaterialQuantityInput(
  text: string,
  { sign }: MaterialQuantityOptions,
): MaterialQuantityResult {
  const trimmed = text.trim().replace('−', '-')
  if (trimmed === '') return fail('required')
  const prefix = trimmed[0]
  const signed = prefix === '-' || prefix === '+'
  const negative = prefix === '-'
  if (signed && sign === 'positive') {
    if (negative) return fail('negative')
    return fail('invalid')
  }
  const body = signed ? trimmed.slice(1) : trimmed
  if (body.trim() === '') return fail('invalid')
  const parsed = parseDecimalInput(body, OPTIONS)
  if (!parsed.ok) return fail(parsed.error === 'negative' ? 'invalid' : parsed.error)
  if (ZERO.test(parsed.amount)) return fail('zero')
  return { ok: true, quantity: negative ? `-${parsed.amount}` : parsed.amount }
}
