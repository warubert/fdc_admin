// Intenção de inclusão de taxa de overhead: a chave de idempotência pertence ao pedido normalizado
// (research R5). Sem dependência de React, Redux ou HTTP.
import type { OverheadRateRequest } from './overheadRate'

export interface OverheadIntent {
  readonly key: string
  readonly request: OverheadRateRequest
}

/** Mesmo pedido reutiliza a chave (nova tentativa); qualquer diferença gera chave nova. */
export function nextOverheadIntent(
  previous: OverheadIntent | null,
  request: OverheadRateRequest,
  newKey: () => string,
): OverheadIntent {
  if (
    previous &&
    previous.request.hourly_rate === request.hourly_rate &&
    previous.request.effective_from === request.effective_from
  ) {
    return previous
  }
  return { key: newKey(), request }
}
