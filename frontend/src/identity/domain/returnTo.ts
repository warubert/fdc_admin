const MAX_LENGTH = 2048
const FALLBACK = '/'
// eslint-disable-next-line no-control-regex
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/
const LOGIN_DESTINATION = /^\/login(?:[/?#]|$)/

/**
 * Endereço interno seguro para voltar depois do login. Aceita somente caminhos do próprio
 * site; qualquer outro valor (externo, ambíguo ou o próprio login) vira `/`.
 */
export function sanitizeReturnTo(raw: string | null | undefined): string {
  if (!raw || raw.length > MAX_LENGTH) return FALLBACK
  if (!raw.startsWith('/') || raw.startsWith('//')) return FALLBACK
  if (raw.includes('\\') || CONTROL_CHARACTERS.test(raw)) return FALLBACK
  if (LOGIN_DESTINATION.test(raw)) return FALLBACK
  return raw
}
