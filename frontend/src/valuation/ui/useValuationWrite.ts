'use client'

import { useRef, useState } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { useAppStore } from '../../store/hooks'
import type { ValuationError } from '../domain/valuationError'
import {
  valuationWriteMessage,
  type ValuationMessage,
  type ValuationOperation,
} from './valuationMessages'

/** Resultado de uma escrita de diálogo, na forma que os diálogos tratam. */
export type WriteOutcome<T> =
  | { kind: 'done'; value: T }
  /** A loja ou a sessão mudou durante a chamada: nada a mostrar. */
  | { kind: 'discarded' }
  | { kind: 'failed'; error: ValuationError }

function outcomeOf<T>(result: { meta: object; payload?: unknown }): WriteOutcome<T> {
  const meta = result.meta as { requestStatus: string; discarded?: boolean }
  if (meta.requestStatus === 'fulfilled') return { kind: 'done', value: result.payload as T }
  if (meta.discarded) return { kind: 'discarded' }
  return {
    kind: 'failed',
    error: (result.payload as ValuationError | undefined) ?? { kind: 'unexpected' },
  }
}

/**
 * Envio de uma escrita de diálogo: um envio por vez (duplo clique ignorado), `aria-busy` e a
 * mensagem da recusa. Nunca repete a escrita (a nova tentativa é uma ação da pessoa).
 */
export function useValuationWrite(operation: ValuationOperation) {
  const store = useAppStore()
  const [submitting, setSubmitting] = useState(false)
  const [failure, setFailure] = useState<ValuationMessage | null>(null)
  const busyRef = useRef(false)

  async function run<T>(
    start: () => Promise<{ meta: object; payload?: unknown }>,
  ): Promise<WriteOutcome<T> | null> {
    if (busyRef.current) return null
    busyRef.current = true
    setSubmitting(true)
    setFailure(null)
    const outcome = outcomeOf<T>(await start())
    busyRef.current = false
    setSubmitting(false)
    if (outcome.kind === 'failed') {
      // Sessão encerrada pela renovação recusada: o SessionGate leva ao login, sem mensagem.
      const ended =
        outcome.error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())
      if (!ended) setFailure(valuationWriteMessage(operation, outcome.error))
    }
    return outcome
  }

  return { submitting, failure, run }
}
