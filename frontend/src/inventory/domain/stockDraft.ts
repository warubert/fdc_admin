import type { StockSetRequest } from './stock'

/** Estado local do diálogo "Definir quantidade". */
export interface StockDraft {
  readonly quantityText: string
  readonly note: string
}

export type StockQuantityError = 'required' | 'invalid' | 'negative' | 'too_large'
export type NoteError = 'too_long'

export interface StockDraftErrors {
  readonly quantity?: StockQuantityError
  readonly note?: NoteError
}

export type StockDraftValidation =
  | { readonly ok: true; readonly request: StockSetRequest }
  | { readonly ok: false; readonly errors: StockDraftErrors }

/** Limite da observação dos movimentos (o mesmo do backend). */
export const NOTE_MAX_LENGTH = 500
const MAX_QUANTITY_DIGITS = 9
const QUANTITY_PATTERN = /^([+\-−]?)(\d+)$/

export type StockQuantityResult =
  | { readonly ok: true; readonly quantity: number }
  | { readonly ok: false; readonly error: StockQuantityError }

/** Quantidade desejada: inteiro maior ou igual a zero, com até nove dígitos. */
export function parseStockQuantity(text: string): StockQuantityResult {
  const body = text.trim()
  if (body === '') return { ok: false, error: 'required' }
  const match = QUANTITY_PATTERN.exec(body)
  if (!match) return { ok: false, error: 'invalid' }
  const [, sign, digitsRaw] = match
  if (sign === '-' || sign === '−') return { ok: false, error: 'negative' }
  const digits = digitsRaw.replace(/^0+(?=\d)/, '')
  if (digits.length > MAX_QUANTITY_DIGITS) return { ok: false, error: 'too_large' }
  return { ok: true, quantity: Number(digits) }
}

/** Valida o rascunho e devolve o pedido normalizado ou os erros por campo. */
export function validateStockDraft(draft: StockDraft): StockDraftValidation {
  let errors: StockDraftErrors = {}
  const quantity = parseStockQuantity(draft.quantityText)
  if (!quantity.ok) errors = { ...errors, quantity: quantity.error }
  const note = draft.note.trim()
  if (note.length > NOTE_MAX_LENGTH) errors = { ...errors, note: 'too_long' }
  if (!quantity.ok || errors.note) return { ok: false, errors }
  return { ok: true, request: { quantity: quantity.quantity, note: note === '' ? null : note } }
}

/** O formulário começa com o saldo atual. */
export const draftFromBalance = (balance: number): StockDraft => ({
  quantityText: String(balance),
  note: '',
})

export const isStockDraftDirty = (draft: StockDraft, balance: number): boolean =>
  draft.quantityText !== String(balance) || draft.note !== ''

/** Diferença prevista em relação ao saldo atual: só orientação (o servidor decide). */
export const stockDifference = (current: number, desired: number): number => desired - current
