// Analisador do formato decimal brasileiro digitado em campos de dinheiro. Só manipulação de
// texto: sem converter para número, sem aritmética e sem formatadores numéricos (Princípio V).

export type DecimalInputError =
  'required' | 'negative' | 'invalid' | 'too_many_decimals' | 'too_large' | 'ambiguous_dot'

export interface DecimalInputOptions {
  /** Máximo de casas decimais aceitas (2 no preço, 6 no custo unitário). */
  readonly maxFractionDigits: number
  /**
   * Como tratar um único ponto seguido de exatamente três dígitos ("1.234"): `thousands` o lê
   * como separador de milhar; `ambiguous` o recusa e pede vírgula.
   */
  readonly dotThreeDigits: 'thousands' | 'ambiguous'
}

export type DecimalParseResult =
  | { readonly ok: true; readonly amount: string }
  | { readonly ok: false; readonly error: DecimalInputError }

const MAX_INTEGER_DIGITS = 12
const THOUSANDS_PATTERN = /^\d{1,3}(\.\d{3})+$/
const CURRENCY_PREFIX = /^r\$\s*/i

const fail = (error: DecimalInputError): DecimalParseResult => ({ ok: false, error })

/** Remove zeros à esquerda mantendo ao menos um dígito. */
const trimLeadingZeros = (digits: string) => digits.replace(/^0+(?=\d)/, '')

function build(integerPart: string, fraction: string | null): DecimalParseResult {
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

function parseWithComma(body: string, options: DecimalInputOptions): DecimalParseResult {
  const parts = body.split(',')
  if (parts.length !== 2) return fail('invalid')
  const [left, right] = parts
  const integer = integerDigits(left)
  if (integer === null || right === '' || !/^\d+$/.test(right)) return fail('invalid')
  if (right.length > options.maxFractionDigits) return fail('too_many_decimals')
  return build(integer, right)
}

function parseDotOnly(body: string, options: DecimalInputOptions): DecimalParseResult {
  const parts = body.split('.')
  if (parts.length > 2) {
    return THOUSANDS_PATTERN.test(body) ? build(body.replaceAll('.', ''), null) : fail('invalid')
  }
  const [left, right] = parts
  if (left === '' || right === '') return fail('invalid')
  // Ponto seguido de exatamente três dígitos, com 1–3 dígitos antes, pode ser milhar ("1.234").
  if (right.length === 3 && left.length <= 3) {
    return options.dotThreeDigits === 'thousands'
      ? build(left + right, null)
      : fail('ambiguous_dot')
  }
  if (right.length > options.maxFractionDigits) return fail('too_many_decimals')
  return build(left, right)
}

/**
 * Valida e normaliza o texto digitado no formato brasileiro para o formato do contrato
 * (`^[0-9]+(\.[0-9]{1,N})?$`). A fração é mantida como digitada: não é completada nem arredondada.
 */
export function parseDecimalInput(text: string, options: DecimalInputOptions): DecimalParseResult {
  const body = text.trim().replace(CURRENCY_PREFIX, '').trim()
  if (body === '') return fail('required')
  if (body.startsWith('-')) return fail('negative')
  if (!/^[0-9.,]+$/.test(body)) return fail('invalid')
  if (body.includes(',')) return parseWithComma(body, options)
  if (!body.includes('.')) return build(body, null)
  return parseDotOnly(body, options)
}
