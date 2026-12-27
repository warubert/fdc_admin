import type { StockSetRequest } from './stock'

/** Intenção de definir o estoque: a chave de idempotência pertence a este pedido normalizado. */
export interface StockSetIntent {
  readonly key: string
  readonly request: StockSetRequest
}

export function sameRequest(a: StockSetRequest, b: StockSetRequest): boolean {
  return a.quantity === b.quantity && a.note === b.note
}

/**
 * Reutiliza a intenção anterior quando o pedido normalizado é o mesmo (nova tentativa com os
 * mesmos dados); com qualquer diferença gera uma chave nova (Princípio V).
 */
export function nextIntent(
  previous: StockSetIntent | null,
  request: StockSetRequest,
  newKey: () => string,
): StockSetIntent {
  if (previous && sameRequest(previous.request, request)) return previous
  return { key: newKey(), request }
}
