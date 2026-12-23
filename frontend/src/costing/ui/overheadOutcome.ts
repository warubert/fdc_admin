import type { CostingError } from '../domain/costingError'

/** Resultado de um thunk de escrita da taxa de overhead, na forma que os diálogos tratam. */
export type OverheadOutcome =
  | { kind: 'done' }
  /** A loja ou a sessão mudou durante a chamada: nada a mostrar. */
  | { kind: 'discarded' }
  | { kind: 'failed'; error: CostingError }

export function overheadOutcomeOf(result: { meta: object; payload?: unknown }): OverheadOutcome {
  const meta = result.meta as { requestStatus: string; discarded?: boolean }
  if (meta.requestStatus === 'fulfilled') return { kind: 'done' }
  if (meta.discarded) return { kind: 'discarded' }
  return {
    kind: 'failed',
    error: (result.payload as CostingError | undefined) ?? { kind: 'unexpected' },
  }
}
