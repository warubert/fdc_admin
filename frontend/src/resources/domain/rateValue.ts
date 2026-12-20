// Valor de taxa (BRL por hora) digitado no formato brasileiro. Só texto decimal exato (Princípio V).
import {
  parseDecimalInput,
  type DecimalInputError,
  type DecimalInputOptions,
} from '../../shared/domain/decimalInput'
import type { RateValue } from './rate'

export type RateInputError = DecimalInputError

const OPTIONS: DecimalInputOptions = { maxFractionDigits: 6, dotThreeDigits: 'ambiguous' }
/** Limite do contrato: `^[0-9]{1,9}(\.[0-9]{1,6})?$`. */
const MAX_INTEGER_DIGITS = 9

export type RateInputResult =
  | { readonly ok: true; readonly value: RateValue }
  | { readonly ok: false; readonly error: RateInputError }

/** Normaliza "1.234,567891" para "1234.567891"; zero é uma taxa válida. */
export function parseRateInput(text: string): RateInputResult {
  const parsed = parseDecimalInput(text, OPTIONS)
  if (!parsed.ok) return { ok: false, error: parsed.error }
  const [integer] = parsed.amount.split('.')
  if (integer.length > MAX_INTEGER_DIGITS) return { ok: false, error: 'too_large' }
  return { ok: true, value: parsed.amount }
}
