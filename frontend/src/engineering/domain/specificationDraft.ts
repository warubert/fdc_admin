// Validação dos diálogos de item, operação e observação (FR-010). Só manipulação de texto para
// decimais; entrada pelo analisador compartilhado (Princípio V).
import {
  parseDecimalInput,
  type DecimalInputError,
  type DecimalInputOptions,
} from '../../shared/domain/decimalInput'
import { isBelowHundred, isPositiveDecimalText } from './decimalRange'
import type { ItemInput, ItemKind, OperationInput, UnitCode } from './specification'

export const ITEM_MAX = 200
export const OPERATION_MAX = 100
export const NAME_MAX = 100
export const NOTES_MAX = 1000
export const SEQUENCE_MIN = 1
export const SEQUENCE_MAX = 9999

const QUANTITY_OPTIONS: DecimalInputOptions = {
  maxFractionDigits: 6,
  dotThreeDigits: 'ambiguous',
}
const LOSS_OPTIONS: DecimalInputOptions = { maxFractionDigits: 4, dotThreeDigits: 'ambiguous' }

export interface ItemDraft {
  readonly materialId: string | null
  readonly kind: ItemKind
  readonly quantity: string
  readonly unit: UnitCode | null
  readonly plannedLossPercent: string
}

export interface OperationDraft {
  readonly sequence: string
  readonly name: string
  readonly workCenterId: string | null
  readonly machineId: string | null
  readonly setupMinutes: string
  readonly runMinutesPerUnit: string
}

export interface ItemDraftErrors {
  readonly materialId?: 'required' | 'duplicate'
  readonly quantity?: DecimalInputError | 'not_positive'
  readonly unit?: 'required' | 'not_allowed'
  readonly plannedLossPercent?: DecimalInputError | 'too_high'
  readonly form?: 'too_many_items'
}

export interface OperationDraftErrors {
  readonly sequence?: 'required' | 'invalid' | 'out_of_range' | 'duplicate'
  readonly name?: 'required' | 'too_long' | 'invalid_chars'
  readonly workCenterId?: 'required'
  readonly setupMinutes?: DecimalInputError
  readonly runMinutesPerUnit?: DecimalInputError
  readonly form?: 'both_times_zero' | 'too_many_operations'
}

export interface ItemContext {
  /** Materiais dos outros itens (na edição, sem o próprio). */
  readonly otherMaterialIds: readonly string[]
  /** `null`: unidades ainda não carregadas; o servidor decide. */
  readonly allowedUnits: readonly UnitCode[] | null
  readonly itemCount: number
  readonly editing: boolean
}

export interface OperationContext {
  readonly otherSequences: readonly number[]
  readonly operationCount: number
  readonly editing: boolean
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] }

const DIGITS = '0123456789'

/** Inteiro de uma sequência só de dígitos (até 4 após remover zeros à esquerda). */
function integerFromDigits(digits: string): number {
  return [...digits].reduce((total, digit) => total * 10 + DIGITS.indexOf(digit), 0)
}

function parseSequence(
  text: string,
): { ok: true; value: number } | { ok: false; error: 'required' | 'invalid' | 'out_of_range' } {
  const body = text.trim()
  if (body === '') return { ok: false, error: 'required' }
  if (!/^\d+$/.test(body)) return { ok: false, error: 'invalid' }
  const significant = body.replace(/^0+/, '')
  if (significant.length === 0 || significant.length > 4) {
    return { ok: false, error: 'out_of_range' }
  }
  return { ok: true, value: integerFromDigits(significant) }
}

/** Caracteres de controle (U+0000–U+001F e U+007F), sem expressão regular. */
const hasControlChars = (text: string): boolean =>
  [...text].some((char) => {
    const code = char.charCodeAt(0)
    return code <= 0x1f || code === 0x7f
  })

export function validateItemDraft(draft: ItemDraft, context: ItemContext): ItemDraftErrors {
  const errors: Mutable<ItemDraftErrors> = {}
  if (!draft.materialId) errors.materialId = 'required'
  else if (context.otherMaterialIds.includes(draft.materialId)) errors.materialId = 'duplicate'

  const quantity = parseDecimalInput(draft.quantity, QUANTITY_OPTIONS)
  if (!quantity.ok) errors.quantity = quantity.error
  else if (!isPositiveDecimalText(quantity.amount)) errors.quantity = 'not_positive'

  if (!draft.unit) errors.unit = 'required'
  else if (context.allowedUnits && !context.allowedUnits.includes(draft.unit)) {
    errors.unit = 'not_allowed'
  }

  const loss = parseDecimalInput(draft.plannedLossPercent, LOSS_OPTIONS)
  if (!loss.ok) errors.plannedLossPercent = loss.error
  else if (!isBelowHundred(loss.amount)) errors.plannedLossPercent = 'too_high'

  if (!context.editing && context.itemCount >= ITEM_MAX) errors.form = 'too_many_items'
  return errors
}

export function validateOperationDraft(
  draft: OperationDraft,
  context: OperationContext,
): OperationDraftErrors {
  const errors: Mutable<OperationDraftErrors> = {}
  const sequence = parseSequence(draft.sequence)
  if (!sequence.ok) errors.sequence = sequence.error
  else if (context.otherSequences.includes(sequence.value)) errors.sequence = 'duplicate'

  const name = draft.name.trim()
  if (name === '') errors.name = 'required'
  else if (name.length > NAME_MAX) errors.name = 'too_long'
  else if (hasControlChars(name)) errors.name = 'invalid_chars'

  if (!draft.workCenterId) errors.workCenterId = 'required'

  const setup = parseDecimalInput(draft.setupMinutes, QUANTITY_OPTIONS)
  const run = parseDecimalInput(draft.runMinutesPerUnit, QUANTITY_OPTIONS)
  if (!setup.ok) errors.setupMinutes = setup.error
  if (!run.ok) errors.runMinutesPerUnit = run.error
  if (
    setup.ok &&
    run.ok &&
    !isPositiveDecimalText(setup.amount) &&
    !isPositiveDecimalText(run.amount)
  ) {
    errors.form = 'both_times_zero'
  }

  if (!context.editing && context.operationCount >= OPERATION_MAX && !errors.form) {
    errors.form = 'too_many_operations'
  }
  return errors
}

/** Valores normalizados (decimal com ponto) ou `null` se o rascunho for inválido. */
export function toItemInput(draft: ItemDraft): ItemInput | null {
  const quantity = parseDecimalInput(draft.quantity, QUANTITY_OPTIONS)
  const loss = parseDecimalInput(draft.plannedLossPercent, LOSS_OPTIONS)
  if (!draft.materialId || !draft.unit || !quantity.ok || !loss.ok) return null
  return {
    materialId: draft.materialId,
    kind: draft.kind,
    quantity: quantity.amount,
    unit: draft.unit,
    plannedLossPercent: loss.amount,
  }
}

export function toOperationInput(draft: OperationDraft): OperationInput | null {
  const sequence = parseSequence(draft.sequence)
  const setup = parseDecimalInput(draft.setupMinutes, QUANTITY_OPTIONS)
  const run = parseDecimalInput(draft.runMinutesPerUnit, QUANTITY_OPTIONS)
  if (!sequence.ok || !draft.workCenterId || !setup.ok || !run.ok) return null
  return {
    sequence: sequence.value,
    name: draft.name.trim(),
    workCenterId: draft.workCenterId,
    machineId: draft.machineId,
    setupMinutes: setup.amount,
    runMinutesPerUnit: run.amount,
  }
}

export const validateNotes = (text: string): 'too_long' | null =>
  text.length > NOTES_MAX ? 'too_long' : null

/** Observação vazia ou só com espaços vira `null`. */
export function normalizeNotes(text: string): string | null {
  const trimmed = text.trim()
  return trimmed === '' ? null : trimmed
}
