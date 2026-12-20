import type { EngineeringError } from '../domain/engineeringError'

/** Resultado de um thunk de escrita, na forma que os diálogos tratam. */
export type Outcome<T = undefined> =
  | { kind: 'done'; value: T }
  /** A loja ou a sessão mudou durante a chamada: nada a mostrar. */
  | { kind: 'discarded' }
  | { kind: 'failed'; error: EngineeringError }

export function outcomeOf<T = undefined>(result: { meta: object; payload?: unknown }): Outcome<T> {
  const meta = result.meta as { requestStatus: string; discarded?: boolean }
  if (meta.requestStatus === 'fulfilled') return { kind: 'done', value: result.payload as T }
  if (meta.discarded) return { kind: 'discarded' }
  return {
    kind: 'failed',
    error: (result.payload as EngineeringError | undefined) ?? { kind: 'unexpected' },
  }
}
