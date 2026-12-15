/** Limite por temporizador: `setTimeout` estoura acima de ~24,8 dias. */
export const MAX_TIMER_DELAY_MS = 24 * 60 * 60 * 1000

/** `expiresAt` em segundos (Unix); `nowMs` em milissegundos. */
export function isSessionExpired(expiresAt: number, nowMs: number): boolean {
  return nowMs >= expiresAt * 1000
}

/** Atraso até a próxima verificação: o tempo restante, no máximo 24 h; 0 se já venceu. */
export function nextExpiryDelay(expiresAt: number, nowMs: number): number {
  return Math.min(Math.max(expiresAt * 1000 - nowMs, 0), MAX_TIMER_DELAY_MS)
}

/** Antecedência da renovação em relação à expiração do token de acesso. */
export const RENEWAL_MARGIN_MS = 60 * 1000

/** A renovação fica devida a partir de `RENEWAL_MARGIN_MS` antes de `expiresAt` (segundos). */
export function isRenewalDue(expiresAt: number, nowMs: number): boolean {
  return nowMs >= expiresAt * 1000 - RENEWAL_MARGIN_MS
}

/** Atraso até a renovação: no máximo 24 h; 0 se já está devida. */
export function nextRenewalDelay(expiresAt: number, nowMs: number): number {
  return Math.min(Math.max(expiresAt * 1000 - RENEWAL_MARGIN_MS - nowMs, 0), MAX_TIMER_DELAY_MS)
}
