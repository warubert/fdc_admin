import { parseUnitCostInput, type UnitCostInputError } from './unitCost'
import type { ManualReason, MovementRequest, MovementType } from './stock'

/** Estado local do diálogo "Registrar movimento". */
export interface MovementDraft {
  readonly type: MovementType
  readonly quantityText: string
  readonly reason: ManualReason | ''
  readonly note: string
  readonly unitCostText: string
}

export type QuantityError = 'required' | 'invalid' | 'zero' | 'negative_not_allowed' | 'too_large'
export type ReasonError = 'required'
export type NoteError = 'required_for_other' | 'too_long'

export interface MovementDraftErrors {
  readonly quantity?: QuantityError
  readonly reason?: ReasonError
  readonly note?: NoteError
  readonly unitCost?: UnitCostInputError
}

export type MovementValidation =
  | { readonly ok: true; readonly request: MovementRequest }
  | { readonly ok: false; readonly errors: MovementDraftErrors }

export const NOTE_MAX_LENGTH = 500
const MAX_QUANTITY_DIGITS = 9
const QUANTITY_PATTERN = /^([+\-−]?)(\d+)$/

export type QuantityResult =
  | { readonly ok: true; readonly quantity: number }
  | { readonly ok: false; readonly error: QuantityError }

export function parseQuantity(text: string, type: MovementType): QuantityResult {
  const body = text.trim()
  if (body === '') return { ok: false, error: 'required' }
  const match = QUANTITY_PATTERN.exec(body)
  if (!match) return { ok: false, error: 'invalid' }
  const [, sign, digitsRaw] = match
  const digits = digitsRaw.replace(/^0+(?=\d)/, '')
  if (digits.length > MAX_QUANTITY_DIGITS) return { ok: false, error: 'too_large' }
  if (digits === '0') return { ok: false, error: 'zero' }
  const negative = sign === '-' || sign === '−'
  if (negative && type !== 'adjustment') return { ok: false, error: 'negative_not_allowed' }
  return { ok: true, quantity: negative ? -+digits : +digits }
}

/** Custo só acompanha entrada e ajuste positivo (data-model.md → `MovementRequest.unitCost`). */
export function acceptsUnitCost(type: MovementType, quantity: number): boolean {
  return type === 'inbound' || (type === 'adjustment' && quantity > 0)
}

/** Variação do saldo: `+q` (entrada), `−q` (saída) ou `q` (ajuste, já com sinal). */
export function signedDelta(request: Pick<MovementRequest, 'type' | 'quantity'>): number {
  return request.type === 'outbound' ? -request.quantity : request.quantity
}

/** Saldo previsto: só orientação no diálogo (o servidor decide). */
export function projectedBalance(
  current: number,
  request: Pick<MovementRequest, 'type' | 'quantity'>,
): number {
  return current + signedDelta(request)
}

/** Valida o rascunho e devolve o pedido normalizado ou os erros por campo. */
export function validateMovementDraft(
  draft: MovementDraft,
  options: { canSendUnitCost: boolean },
): MovementValidation {
  let errors: MovementDraftErrors = {}
  const quantity = parseQuantity(draft.quantityText, draft.type)
  if (!quantity.ok) errors = { ...errors, quantity: quantity.error }
  if (draft.reason === '') errors = { ...errors, reason: 'required' }

  const note = draft.note.trim()
  if (draft.reason === 'other' && note === '') errors = { ...errors, note: 'required_for_other' }
  else if (note.length > NOTE_MAX_LENGTH) errors = { ...errors, note: 'too_long' }

  let unitCost: string | null = null
  if (
    quantity.ok &&
    options.canSendUnitCost &&
    acceptsUnitCost(draft.type, quantity.quantity) &&
    draft.unitCostText.trim() !== ''
  ) {
    const parsed = parseUnitCostInput(draft.unitCostText)
    if (parsed.ok) unitCost = parsed.unitCost
    else errors = { ...errors, unitCost: parsed.error }
  }

  if (!quantity.ok || draft.reason === '' || Object.keys(errors).length > 0) {
    return { ok: false, errors }
  }
  return {
    ok: true,
    request: {
      type: draft.type,
      quantity: quantity.quantity,
      reason: draft.reason,
      note: note === '' ? null : note,
      unitCost,
    },
  }
}
