// CEP como texto de 8 dígitos, sem conversão numérica (ADR-033).

const TYPED = /^\s*(\d{5})-?(\d{3})\s*$/

/** `" 01000-000 "` → `"01000000"`; texto que não é CEP → `null`. */
export function normalizePostalCode(text: string): string | null {
  const match = TYPED.exec(text)
  return match ? `${match[1]}${match[2]}` : null
}

/** `"01000000"` → `"01000-000"`. */
export function formatPostalCode(digits: string): string {
  return `${digits.slice(0, 5)}-${digits.slice(5)}`
}
