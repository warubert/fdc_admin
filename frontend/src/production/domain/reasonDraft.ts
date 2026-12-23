// Motivos e notas digitados (data-model.md `ReasonRequest.reason`, `CompleteRequest.reason`,
// `CloseRequest.note`): apara as pontas, limita a 500 caracteres; vazio só é aceito onde opcional.
export const REASON_MAX = 500

export type ReasonError = 'required' | 'too_long'
export type ReasonResult<T> = { ok: true; value: T } | { ok: false; error: ReasonError }

/** Motivo obrigatório (cancelar, pausar, estornar). */
export function validateReason(text: string): ReasonResult<string> {
  const value = text.trim()
  if (value === '') return { ok: false, error: 'required' }
  if (value.length > REASON_MAX) return { ok: false, error: 'too_long' }
  return { ok: true, value }
}

/** Motivo da conclusão: exigido só quando as peças boas ficam abaixo da quantidade da ordem. */
export function validateCompletionReason(
  text: string,
  goodQuantity: number,
  quantity: number,
): ReasonResult<string | null> {
  const value = text.trim()
  if (value.length > REASON_MAX) return { ok: false, error: 'too_long' }
  if (value === '') {
    return goodQuantity < quantity ? { ok: false, error: 'required' } : { ok: true, value: null }
  }
  return { ok: true, value }
}

/** Nota de encerramento, opcional: vazia é omitida. */
export function validateClosingNote(text: string): ReasonResult<string | null> {
  const value = text.trim()
  if (value.length > REASON_MAX) return { ok: false, error: 'too_long' }
  return { ok: true, value: value === '' ? null : value }
}
