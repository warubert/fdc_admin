// Intenção de inclusão de taxa: a chave de idempotência pertence a um dono e a um pedido
// normalizado (research R8). Sem dependência de React, Redux ou HTTP.
import type { RateOwner, RateRequest } from './rate'

export interface RateIntent {
  readonly key: string
  readonly owner: RateOwner
  readonly request: RateRequest
}

function sameRequest(a: RateRequest, b: RateRequest): boolean {
  const left = a as unknown as Record<string, string>
  const right = b as unknown as Record<string, string>
  const keys = Object.keys(left)
  return keys.length === Object.keys(right).length && keys.every((key) => left[key] === right[key])
}

/**
 * Reutiliza a intenção anterior quando dono e pedido normalizado são iguais (nova tentativa com
 * os mesmos dados); com qualquer diferença usa a chave nova. "25,5" e "25,50" geram "25.5" e
 * "25.50", pedidos diferentes.
 */
export function nextRateIntent(
  previous: RateIntent | null,
  owner: RateOwner,
  request: RateRequest,
  newKey: () => string,
): RateIntent {
  if (
    previous &&
    previous.owner.kind === owner.kind &&
    previous.owner.id === owner.id &&
    sameRequest(previous.request, request)
  ) {
    return previous
  }
  return { key: newKey(), owner, request }
}
