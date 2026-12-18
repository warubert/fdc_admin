// Rascunho do diálogo "Registrar movimento" do material. Só texto decimal exato (Princípio V).
import { NOTE_MAX_LENGTH } from '../../inventory/domain/movementDraft'
import { parseUnitCostInput, type UnitCostInputError } from '../../inventory/domain/unitCost'
import {
  parseMaterialQuantityInput,
  type MaterialQuantityError,
} from '../../materials/domain/materialQuantity'
import type { UnitCode } from '../../materials/domain/unit'
import { addDecimalText } from './decimalText'
import type { ManualReason, MaterialMovementRequest, MovementType } from './materialStock'

export { NOTE_MAX_LENGTH }

/** Estado local do diálogo. */
export interface MaterialMovementDraft {
  readonly type: MovementType
  readonly unitCode: UnitCode
  readonly quantityText: string
  readonly reason: ManualReason | ''
  readonly note: string
  readonly unitCostText: string
}

export type UnitCodeError = 'required' | 'not_allowed'
export type NoteError = 'required_for_other' | 'too_long'

export interface MaterialDraftErrors {
  readonly quantity?: MaterialQuantityError
  readonly unitCode?: UnitCodeError
  readonly reason?: 'required'
  readonly note?: NoteError
  readonly unitCost?: UnitCostInputError
}

export type MaterialMovementValidation =
  | { readonly ok: true; readonly request: MaterialMovementRequest }
  | { readonly ok: false; readonly errors: MaterialDraftErrors }

/** Tipo "Entrada", unidade-base e demais campos vazios. */
export function initialMaterialMovementDraft(baseUnit: UnitCode): MaterialMovementDraft {
  return {
    type: 'inbound',
    unitCode: baseUnit,
    quantityText: '',
    reason: '',
    note: '',
    unitCostText: '',
  }
}

/** Custo só acompanha entrada e ajuste positivo (data-model.md → `unitCost`). */
export function acceptsUnitCost(type: MovementType, quantity: string): boolean {
  return type === 'inbound' || (type === 'adjustment' && !quantity.startsWith('-'))
}

/** Variação do saldo: `q` (entrada), `-q` (saída) ou `q` (ajuste, já com sinal). */
export function signedQuantity(type: MovementType, quantity: string): string {
  return type === 'outbound' ? `-${quantity}` : quantity
}

/**
 * Saldo previsto: só orientação, e só quando a unidade é a base (research R4); em outra unidade
 * a conversão é do servidor. Pode ser negativo.
 */
export function projectedBalance(
  current: string,
  request: Pick<MaterialMovementRequest, 'type' | 'unitCode' | 'quantity'>,
  baseUnit: UnitCode,
): string | null {
  if (request.unitCode !== baseUnit) return null
  return addDecimalText(current, signedQuantity(request.type, request.quantity))
}

/** Valida o rascunho e devolve o pedido normalizado ou os erros por campo. */
export function validateMaterialMovementDraft(
  draft: MaterialMovementDraft,
  options: { unitOptions: readonly UnitCode[]; canSendUnitCost: boolean },
): MaterialMovementValidation {
  let errors: MaterialDraftErrors = {}
  const quantity = parseMaterialQuantityInput(draft.quantityText, {
    sign: draft.type === 'adjustment' ? 'signed' : 'positive',
  })
  if (!quantity.ok) errors = { ...errors, quantity: quantity.error }
  if (!options.unitOptions.includes(draft.unitCode)) errors = { ...errors, unitCode: 'not_allowed' }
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
      unitCode: draft.unitCode,
      quantity: quantity.quantity,
      reason: draft.reason,
      note: note === '' ? null : note,
      unitCost,
    },
  }
}
