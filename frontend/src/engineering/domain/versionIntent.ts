// Intenção de criação de versão: a chave de idempotência pertence a este pedido normalizado
// (research R6).
export interface VersionRequest {
  readonly variantId: string
  readonly sourceVersionId: string | null
  readonly notes: string | null
}

export interface VersionIntent {
  readonly key: string
  readonly request: VersionRequest
}

const sameRequest = (a: VersionRequest, b: VersionRequest) =>
  a.variantId === b.variantId && a.sourceVersionId === b.sourceVersionId && a.notes === b.notes

/** Mesmo pedido reutiliza a chave (nova tentativa); qualquer diferença gera chave nova. */
export function nextVersionIntent(
  previous: VersionIntent | null,
  request: VersionRequest,
  newKey: () => string,
): VersionIntent {
  if (previous && sameRequest(previous.request, request)) return previous
  return { key: newKey(), request }
}
