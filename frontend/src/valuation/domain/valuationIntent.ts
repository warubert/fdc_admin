import type { OpeningValuationRequest, RevaluationRequest } from './valuation'

type ValuationRequest = OpeningValuationRequest | RevaluationRequest

/** Intenção de escrita: a chave de idempotência pertence a este pedido normalizado. */
export interface ValuationIntent<R extends ValuationRequest = ValuationRequest> {
  readonly key: string
  readonly request: R
}

function sameRequest(a: ValuationRequest, b: ValuationRequest): boolean {
  const left = a as unknown as Record<string, string | undefined>
  const right = b as unknown as Record<string, string | undefined>
  const keys = new Set([...Object.keys(left), ...Object.keys(right)])
  for (const key of keys) if (left[key] !== right[key]) return false
  return true
}

/**
 * Reutiliza a intenção anterior quando o pedido normalizado é o mesmo (nova tentativa com os
 * mesmos dados, mesma chave); com qualquer diferença gera uma chave nova (research R5).
 */
export function nextValuationIntent<R extends ValuationRequest>(
  previous: ValuationIntent<R> | null,
  request: R,
  newKey: () => string,
): ValuationIntent<R> {
  if (previous && sameRequest(previous.request, request)) return previous
  return { key: newKey(), request }
}
