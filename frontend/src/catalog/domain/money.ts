// Dinheiro como texto decimal exato (Princípio V): só manipulação de texto, sem converter para
// número, sem aritmética e sem formatadores numéricos.
import { parseDecimalInput, type DecimalInputOptions } from '../../shared/domain/decimalInput'
import type { Amount, PriceInputError } from './price'

export type PriceParseResult =
  | { readonly ok: true; readonly amount: Amount }
  | { readonly ok: false; readonly error: PriceInputError }

const AMOUNT_PATTERN = /^[0-9]+(\.[0-9]{1,2})?$/
const PRICE_OPTIONS: DecimalInputOptions = { maxFractionDigits: 2, dotThreeDigits: 'thousands' }

/** `true` quando o valor é texto no formato decimal do contrato. */
export function isAmount(value: unknown): value is Amount {
  return typeof value === 'string' && AMOUNT_PATTERN.test(value)
}

/** `"0"`, `"0.0"` e `"0.00"`. */
export function isZeroAmount(amount: Amount): boolean {
  return /^0+(\.0+)?$/.test(amount)
}

/**
 * Valida e normaliza o texto digitado no formato brasileiro (research.md R3) para o formato do
 * contrato. A fração é mantida como digitada: não é completada nem arredondada.
 */
export function parsePriceInput(text: string): PriceParseResult {
  const result = parseDecimalInput(text, PRICE_OPTIONS)
  // Com `thousands`, o analisador nunca devolve `ambiguous_dot`.
  return result.ok ? result : { ok: false, error: result.error as PriceInputError }
}

/** `"1234567.5"` → `"R$ 1.234.567,50"`. */
export function formatBrl(amount: Amount): string {
  const [integer, fraction = ''] = amount.split('.')
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `R$ ${grouped},${fraction.padEnd(2, '0')}`
}

/** `"129.90"` → `"129,90"` (valor inicial do campo, sem milhar nem prefixo). */
export function toPriceInputValue(amount: Amount): string {
  return amount.replace('.', ',')
}
