// Intenção de uma escrita de custeio: a chave de idempotência pertence ao corpo enviado
// (research R5). Fixar o custo padrão não tem corpo: o corpo é o texto vazio.
export interface CostingIntent {
  readonly key: string
  /** Corpo serializado da escrita. */
  readonly body: string
}

/** Mesmo corpo reutiliza a chave (nova tentativa); qualquer diferença gera chave nova. */
export function intentFor(
  previous: CostingIntent | null,
  body: string,
  newKey: () => string,
): CostingIntent {
  if (previous && previous.body === body) return previous
  return { key: newKey(), body }
}
