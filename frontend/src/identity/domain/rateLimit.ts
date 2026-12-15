const DEFAULT_RETRY_AFTER_SECONDS = 60

/** Segundos de espera do `Retry-After`: inteiro ≥ 1; qualquer outro valor vira 60. */
export function parseRetryAfter(header: string | null | undefined): number {
  if (!header || !/^\d+$/.test(header.trim())) return DEFAULT_RETRY_AFTER_SECONDS
  const seconds = Number(header.trim())
  return seconds >= 1 ? seconds : DEFAULT_RETRY_AFTER_SECONDS
}
