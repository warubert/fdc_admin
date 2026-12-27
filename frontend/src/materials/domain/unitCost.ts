// Custo unitário do material: texto decimal exato em BRL por unidade-base (até seis casas).
// Só manipulação de texto, sem conversão para número (Princípio V).
import {
  parseDecimalInput,
  type DecimalInputError,
  type DecimalInputOptions,
} from '../../shared/domain/decimalInput'

/** Texto decimal `^\d+(\.\d{1,6})?$`; nunca convertido para número. */
export type UnitCost = string

export type UnitCostInputError = DecimalInputError

export type UnitCostParseResult =
  | { readonly ok: true; readonly unitCost: UnitCost }
  | { readonly ok: false; readonly error: UnitCostInputError }

// Até seis casas; "1.234" é ambíguo (milhar ou decimal) e é recusado.
const COST_OPTIONS: DecimalInputOptions = { maxFractionDigits: 6, dotThreeDigits: 'ambiguous' }
const UNIT_COST_PATTERN = /^[0-9]+(\.[0-9]{1,6})?$/

/** `true` quando o valor é texto no formato decimal do contrato (até seis casas). */
export function isUnitCost(value: unknown): value is UnitCost {
  return typeof value === 'string' && UNIT_COST_PATTERN.test(value)
}

/** Texto digitado (formato brasileiro) → texto do contrato, sem conversão numérica. */
export function parseUnitCostInput(text: string): UnitCostParseResult {
  const result = parseDecimalInput(text, COST_OPTIONS)
  return result.ok ? { ok: true, unitCost: result.amount } : result
}

/** Fração sem os zeros à direita além da segunda casa (o valor não muda). */
function displayFraction(fraction: string): string {
  return fraction.replace(/0+$/, '').padEnd(2, '0')
}

/** `"12.345600"` → `"R$ 12,3456"`; `"24.000000"` → `"R$ 24,00"`. */
export function formatUnitCost(unitCost: UnitCost): string {
  const [integer, fraction = ''] = unitCost.split('.')
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `R$ ${grouped},${displayFraction(fraction)}`
}

/** Valor inicial do campo: `"24.000000"` → `"24,00"`, sem milhar nem prefixo. */
export function toUnitCostInputValue(unitCost: UnitCost): string {
  const [integer, fraction] = unitCost.split('.')
  return fraction === undefined ? integer : `${integer},${displayFraction(fraction)}`
}
