// Intenção de expedir ou acrescentar evento: a chave de idempotência pertence a este corpo
// normalizado (Princípio V).

export interface ShipmentIntent<R extends object> {
  readonly key: string
  readonly request: R
}

function sameRequest(a: object, b: object): boolean {
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => (a as Record<string, unknown>)[key] === (b as Record<string, unknown>)[key])
  )
}

/** Reutiliza a intenção com o mesmo corpo; com qualquer diferença gera uma chave nova. */
export function nextIntent<R extends object>(
  previous: ShipmentIntent<R> | null,
  request: R,
  newKey: () => string,
): ShipmentIntent<R> {
  if (previous && sameRequest(previous.request, request)) return previous
  return { key: newKey(), request }
}
