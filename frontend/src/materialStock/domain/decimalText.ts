// Aritmética e formatação de quantidades em texto decimal exato. `BigInt` escalado por 10^N:
// sem ponto flutuante nem formatadores numéricos (Princípio V, research R4/R5).
import { formatDecimalText } from '../../materials/domain/conversion'

export type DecimalKind = 'unsigned' | 'signed' | 'free'

const PATTERNS: Record<DecimalKind, RegExp> = {
  unsigned: /^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,6})?$/,
  signed: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]{1,6})?$/,
  free: /^-?[0-9]+(?:\.[0-9]+)?$/,
}

/** `true` quando o valor é texto decimal no padrão do contrato indicado. */
export function isDecimalText(value: unknown, kind: DecimalKind): value is string {
  return typeof value === 'string' && PATTERNS[kind].test(value)
}

interface Parsed {
  readonly negative: boolean
  readonly integer: string
  readonly fraction: string
}

function parse(text: string): Parsed {
  const negative = text.startsWith('-')
  const body = negative ? text.slice(1) : text
  const [integer, fraction = ''] = body.split('.')
  return { negative, integer, fraction }
}

function toScaled(text: string, scale: number): bigint {
  const { negative, integer, fraction } = parse(text)
  const value = BigInt(integer + fraction.padEnd(scale, '0'))
  return negative ? -value : value
}

function scaleOf(...texts: string[]): number {
  return Math.max(...texts.map((text) => parse(text).fraction.length))
}

function fromScaled(value: bigint, scale: number): string {
  const negative = value < 0n
  const digits = (negative ? -value : value).toString().padStart(scale + 1, '0')
  const integer = digits.slice(0, digits.length - scale)
  const fraction = scale === 0 ? '' : digits.slice(digits.length - scale).replace(/0+$/, '')
  const body = fraction === '' ? integer : `${integer}.${fraction}`
  return negative ? `-${body}` : body
}

/** Soma exata de dois textos decimais (com ou sem sinal); sem zeros à direita nem "-0". */
export function addDecimalText(a: string, b: string): string {
  const scale = scaleOf(a, b)
  return fromScaled(toScaled(a, scale) + toScaled(b, scale), scale)
}

/** `true` só para valores estritamente menores que zero ("-0" e "-0.000" não são). */
export function isNegativeDecimalText(text: string): boolean {
  return toScaled(text, scaleOf(text)) < 0n
}

const MINUS = '−'

/** "+1,5", "−2,5" (U+2212) e "0" sem sinal; milhar com ".". */
export function formatSignedDecimalText(text: string): string {
  const exact = addDecimalText(text, '0')
  if (exact === '0') return '0'
  if (exact.startsWith('-')) return `${MINUS}${formatDecimalText(exact.slice(1))}`
  return `+${formatDecimalText(exact)}`
}
