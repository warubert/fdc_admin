import type { ResourceError } from '../domain/resourceError'

/** Resultado de um thunk de escrita, na forma que os diálogos tratam. */
export type Outcome =
  | { kind: 'done' }
  /** A loja ou a sessão mudou durante a chamada: nada a mostrar. */
  | { kind: 'discarded' }
  | { kind: 'failed'; error: ResourceError }

export function outcomeOf(result: { meta: object; payload?: unknown }): Outcome {
  const meta = result.meta as { requestStatus: string; discarded?: boolean }
  if (meta.requestStatus === 'fulfilled') return { kind: 'done' }
  if (meta.discarded) return { kind: 'discarded' }
  return {
    kind: 'failed',
    error: (result.payload as ResourceError | undefined) ?? { kind: 'unexpected' },
  }
}
