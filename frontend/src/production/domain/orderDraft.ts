// Rascunho do formulário de ordem (criar e editar): validação e normalização (data-model.md).
// Peças são inteiros: o texto é validado por regex e só então convertido (`+dígitos`, exato).
import type { CreateOrderRequest, Order, UpdateOrderRequest } from './productionOrder'

export interface OrderDraft {
  readonly quantityText: string
  readonly dueDate: string
  readonly note: string
}

export type OrderDraftErrors = {
  readonly quantity?: 'required' | 'invalid' | 'out_of_range'
  readonly dueDate?: 'invalid'
  readonly note?: 'too_long'
}

export interface OrderDraftValue {
  readonly quantity: number
  readonly dueDate: string | null
  readonly note: string | null
}

export type OrderDraftResult =
  | { readonly ok: true; readonly value: OrderDraftValue }
  | { readonly ok: false; readonly errors: OrderDraftErrors }

export const NOTE_MAX_LENGTH = 1000
export const MAX_PIECES = 1_000_000
const DIGITS = /^\d{1,7}$/
const CIVIL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

/** Inteiro de peças em 1..1.000.000 a partir do texto; o erro diz o motivo. */
export function parsePieces(
  text: string,
): { ok: true; value: number } | { ok: false; error: 'required' | 'invalid' | 'out_of_range' } {
  const body = text.trim()
  if (body === '') return { ok: false, error: 'required' }
  if (!DIGITS.test(body)) return { ok: false, error: 'invalid' }
  const value = +body
  if (value < 1 || value > MAX_PIECES) return { ok: false, error: 'out_of_range' }
  return { ok: true, value }
}

/** `AAAA-MM-DD` que existe no calendário. */
export function isCivilDate(text: string): boolean {
  const match = CIVIL_DATE.exec(text)
  if (!match) return false
  const [year, month, day] = [+match[1], +match[2], +match[3]]
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  )
}

export function validateOrderDraft(draft: OrderDraft): OrderDraftResult {
  let errors: OrderDraftErrors = {}
  const pieces = parsePieces(draft.quantityText)
  if (!pieces.ok) errors = { ...errors, quantity: pieces.error }
  const dueDate = draft.dueDate.trim()
  if (dueDate !== '' && !isCivilDate(dueDate)) errors = { ...errors, dueDate: 'invalid' }
  const note = draft.note.trim()
  if (note.length > NOTE_MAX_LENGTH) errors = { ...errors, note: 'too_long' }
  if (!pieces.ok || Object.keys(errors).length > 0) return { ok: false, errors }
  return {
    ok: true,
    value: {
      quantity: pieces.value,
      dueDate: dueDate === '' ? null : dueDate,
      note: note === '' ? null : note,
    },
  }
}

export const toCreateRequest = (variantId: string, value: OrderDraftValue): CreateOrderRequest => ({
  variantId,
  ...value,
})

/** A revisão vem da ordem lida (concorrência otimista). */
export const toUpdateRequest = (order: Order, value: OrderDraftValue): UpdateOrderRequest => ({
  revision: order.revision,
  ...value,
})

export const draftFromOrder = (order: Order): OrderDraft => ({
  quantityText: String(order.quantity),
  dueDate: order.dueDate ?? '',
  note: order.note ?? '',
})

/** Filtro de prazo da lista: início depois do fim não é consultado. */
export function validateDueFilter(from: string, to: string): 'inverted' | null {
  return from !== '' && to !== '' && from > to ? 'inverted' : null
}
