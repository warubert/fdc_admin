// Dinheiro como texto decimal exato (Princípio V): só manipulação de texto, sem converter para
// número, sem aritmética e sem formatadores numéricos.
import type { Amount, PriceInputError } from './price'

export type PriceParseResult =
  | { readonly ok: true; readonly amount: Amount }
  | { readonly ok: false; readonly error: PriceInputError }

const MAX_INTEGER_DIGITS = 12
const AMOUNT_PATTERN = /^[0-9]+(\.[0-9]{1,2})?$/
const THOUSANDS_PATTERN = /^\d{1,3}(\.\d{3})+$/
const CURRENCY_PREFIX = /^r\$\s*/i

const fail = (error: PriceInputError): PriceParseResult => ({ ok: false, error })

/** `true` quando o valor é texto no formato decimal do contrato. */
export function isAmount(value: unknown): value is Amount {
  return typeof value === 'string' && AMOUNT_PATTERN.test(value)
}

/** `"0"`, `"0.0"` e `"0.00"`. */
export function isZeroAmount(amount: Amount): boolean {
  return /^0+(\.0+)?$/.test(amount)
}

/** Remove zeros à esquerda mantendo ao menos um dígito. */
const trimLeadingZeros = (digits: string) => digits.replace(/^0+(?=\d)/, '')

function build(integerPart: string, fraction: string | null): PriceParseResult {
  const integer = trimLeadingZeros(integerPart)
  if (integer.length > MAX_INTEGER_DIGITS) return fail('too_large')
  return { ok: true, amount: fraction === null ? integer : `${integer}.${fraction}` }
}

/** Parte inteira com separadores de milhar válidos ou só dígitos; `null` se inválida. */
function integerDigits(left: string): string | null {
  if (/^\d+$/.test(left)) return left
  if (THOUSANDS_PATTERN.test(left)) return left.replaceAll('.', '')
  return null
}

function parseWithComma(body: string): PriceParseResult {
  const parts = body.split(',')
  if (parts.length !== 2) return fail('invalid')
  const [left, right] = parts
  const integer = integerDigits(left)
  if (integer === null || right === '' || !/^\d+$/.test(right)) return fail('invalid')
  if (right.length > 2) return fail('too_many_decimals')
  return build(integer, right)
}

function parseDotOnly(body: string): PriceParseResult {
  const parts = body.split('.')
  if (parts.length > 2) {
    return THOUSANDS_PATTERN.test(body) ? build(body.replaceAll('.', ''), null) : fail('invalid')
  }
  const [left, right] = parts
  if (left === '' || right === '') return fail('invalid')
  // Ponto seguido de exatamente três dígitos, com 1–3 dígitos antes, é milhar ("1.234").
  if (right.length === 3 && left.length <= 3) return build(left + right, null)
  if (right.length > 2) return fail('too_many_decimals')
  return build(left, right)
}

/**
 * Valida e normaliza o texto digitado no formato brasileiro (research.md R3) para o formato do
 * contrato. A fração é mantida como digitada: não é completada nem arredondada.
 */
export function parsePriceInput(text: string): PriceParseResult {
  const body = text.trim().replace(CURRENCY_PREFIX, '').trim()
  if (body === '') return fail('required')
  if (body.startsWith('-')) return fail('negative')
  if (!/^[0-9.,]+$/.test(body)) return fail('invalid')
  if (body.includes(',')) return parseWithComma(body)
  if (!body.includes('.')) return build(body, null)
  return parseDotOnly(body)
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
