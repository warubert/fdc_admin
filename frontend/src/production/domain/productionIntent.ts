/** Intenção de escrita: a chave de idempotência pertence a este pedido normalizado (R5). */
export interface ProductionIntent<R extends object = object> {
  readonly key: string
  readonly request: R
}

function sameRequest(a: object, b: object): boolean {
  const left = a as Record<string, unknown>
  const right = b as Record<string, unknown>
  const keys = new Set([...Object.keys(left), ...Object.keys(right)])
  for (const key of keys) if (left[key] !== right[key]) return false
  return true
}

/**
 * Reutiliza a intenção anterior quando o pedido normalizado é o mesmo (nova tentativa consciente,
 * mesma chave); com qualquer diferença gera uma chave nova.
 */
export function nextProductionIntent<R extends object>(
  previous: ProductionIntent<R> | null,
  request: R,
  newKey: () => string,
): ProductionIntent<R> {
  if (previous && sameRequest(previous.request, request)) return previous
  return { key: newKey(), request }
}
