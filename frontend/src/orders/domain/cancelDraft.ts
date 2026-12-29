// Cancelamento pela loja: motivo obrigatório e, com "Outro", observação (FR-014).
import type { StoreCancelReason } from './order'

export const NOTE_MAX_LENGTH = 500

export interface CancelDraft {
  readonly reason: StoreCancelReason | ''
  readonly note: string
}

export interface CancelDraftErrors {
  reason?: 'required'
  note?: 'required' | 'too_long'
}

export interface CancelRequest {
  readonly reason: StoreCancelReason
  readonly note: string | null
}

export function validateCancelDraft({ reason, note }: CancelDraft): CancelDraftErrors {
  const errors: CancelDraftErrors = {}
  const text = note.trim()
  if (reason === '') errors.reason = 'required'
  if (text.length > NOTE_MAX_LENGTH) errors.note = 'too_long'
  else if (reason === 'other' && text === '') errors.note = 'required'
  return errors
}

/** Só para rascunho já validado. */
export function toCancelRequest({ reason, note }: CancelDraft): CancelRequest {
  return { reason: reason as StoreCancelReason, note: note.trim() || null }
}
