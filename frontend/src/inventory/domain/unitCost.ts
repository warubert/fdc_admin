import {
  parseDecimalInput,
  type DecimalInputError,
  type DecimalInputOptions,
} from '../../shared/domain/decimalInput'
import type { UnitCost } from './stock'

export type UnitCostInputError = DecimalInputError

export type UnitCostParseResult =
  | { readonly ok: true; readonly unitCost: UnitCost }
  | { readonly ok: false; readonly error: UnitCostInputError }

// Até seis casas; "1.234" é ambíguo (milhar ou decimal) e é recusado (decisoes-autonomas.md D2).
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
