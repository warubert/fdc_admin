// Rascunhos dos diálogos de valorização. Só texto decimal exato (Princípio V): nada de `Number`.
import {
  parseDecimalInput,
  type DecimalInputError,
  type DecimalInputOptions,
} from '../../shared/domain/decimalInput'
import { addDecimalText } from '../../materialStock/domain/decimalText'
import { parseUnitCostInput } from '../../inventory/domain/unitCost'
import type { OpeningValuationRequest, RevaluationRequest } from './valuation'

export const REASON_MAX_LENGTH = 500

const MONEY_OPTIONS: DecimalInputOptions = { maxFractionDigits: 2, dotThreeDigits: 'thousands' }

export interface OpeningValuationDraft {
  readonly unitCost: string
  /** Só material: unidade em que o custo foi informado. */
  readonly unitCode?: string
}

export interface OpeningValuationErrors {
  readonly unitCost?: DecimalInputError
  readonly unitCode?: 'not_allowed'
}

export type OpeningValuationValidation =
  | { readonly ok: true; readonly request: OpeningValuationRequest }
  | { readonly ok: false; readonly errors: OpeningValuationErrors }

/**
 * Valida o custo unitário e normaliza o pedido. `unit_code` só vai quando a unidade escolhida
 * difere da unidade-base (variante e unidade-base o omitem).
 */
export function validateOpeningValuation(
  draft: OpeningValuationDraft,
  options: { baseUnit: string; unitOptions?: readonly string[] },
): OpeningValuationValidation {
  let errors: OpeningValuationErrors = {}
  const cost = parseUnitCostInput(draft.unitCost)
  if (!cost.ok) errors = { ...errors, unitCost: cost.error }
  const unitCode = draft.unitCode ?? options.baseUnit
  if (options.unitOptions && !options.unitOptions.includes(unitCode)) {
    errors = { ...errors, unitCode: 'not_allowed' }
  }
  if (!cost.ok || Object.keys(errors).length > 0) return { ok: false, errors }
  return {
    ok: true,
    request:
      unitCode === options.baseUnit
        ? { unit_cost: cost.unitCost }
        : { unit_cost: cost.unitCost, unit_code: unitCode },
  }
}

export interface RevaluationDraft {
  readonly stockValue: string
  readonly reason: string
}

export interface RevaluationErrors {
  readonly stockValue?: DecimalInputError | 'unchanged'
  readonly reason?: 'required' | 'too_long'
}

export type RevaluationValidation =
  | { readonly ok: true; readonly request: RevaluationRequest }
  | { readonly ok: false; readonly errors: RevaluationErrors }

/** Valor igual ao atual por comparação exata do texto decimal (sem `Number`). */
const sameValue = (a: string, b: string) => addDecimalText(a, '0') === addDecimalText(b, '0')

/** Valida o novo valor em estoque (diferente do atual) e o motivo (`trim`, até 500). */
export function validateRevaluation(
  draft: RevaluationDraft,
  currentValue: string,
): RevaluationValidation {
  let errors: RevaluationErrors = {}
  const value = parseDecimalInput(draft.stockValue, MONEY_OPTIONS)
  if (!value.ok) errors = { ...errors, stockValue: value.error }
  else if (sameValue(value.amount, currentValue)) errors = { ...errors, stockValue: 'unchanged' }

  const reason = draft.reason.trim()
  if (reason === '') errors = { ...errors, reason: 'required' }
  else if (reason.length > REASON_MAX_LENGTH) errors = { ...errors, reason: 'too_long' }

  if (!value.ok || Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, request: { stock_value: value.amount, reason } }
}
