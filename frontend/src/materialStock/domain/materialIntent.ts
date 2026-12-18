import type { MaterialMovementRequest } from './materialStock'

/** Intenção de movimento: a chave de idempotência pertence a este pedido normalizado. */
export interface MaterialMovementIntent {
  readonly key: string
  readonly request: MaterialMovementRequest
}

export function sameMaterialRequest(
  a: MaterialMovementRequest,
  b: MaterialMovementRequest,
): boolean {
  return (
    a.type === b.type &&
    a.unitCode === b.unitCode &&
    a.quantity === b.quantity &&
    a.reason === b.reason &&
    a.note === b.note &&
    a.unitCost === b.unitCost
  )
}

/**
 * Reutiliza a intenção anterior quando o pedido normalizado é o mesmo (nova tentativa com os
 * mesmos dados); com qualquer diferença, inclusive a unidade, gera uma chave nova (research R3).
 */
export function nextMaterialIntent(
  previous: MaterialMovementIntent | null,
  request: MaterialMovementRequest,
  newKey: () => string,
): MaterialMovementIntent {
  if (previous && sameMaterialRequest(previous.request, request)) return previous
  return { key: newKey(), request }
}
