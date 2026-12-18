import type { MovementRequest } from './stock'

/** Intenção de movimento: a chave de idempotência pertence a este pedido normalizado. */
export interface MovementIntent {
  readonly key: string
  readonly request: MovementRequest
}

export function sameRequest(a: MovementRequest, b: MovementRequest): boolean {
  return (
    a.type === b.type &&
    a.quantity === b.quantity &&
    a.reason === b.reason &&
    a.note === b.note &&
    a.unitCost === b.unitCost
  )
}

/**
 * Reutiliza a intenção anterior quando o pedido normalizado é o mesmo (nova tentativa com os
 * mesmos dados); com qualquer diferença gera uma chave nova (Princípio V).
 */
export function nextIntent(
  previous: MovementIntent | null,
  request: MovementRequest,
  newKey: () => string,
): MovementIntent {
  if (previous && sameRequest(previous.request, request)) return previous
  return { key: newKey(), request }
}
