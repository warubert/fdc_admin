'use client'

import { useRef, useState } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { useAppStore } from '../../store/hooks'
import { outcomeOf, type Outcome } from './outcome'
import {
  productionMessage,
  type ConflictTextOverrides,
  type ProductionMessage,
} from './productionMessages'

/**
 * Envio de uma escrita: um envio por vez (duplo clique ignorado), `aria-busy` e a mensagem da
 * recusa. Nunca repete a escrita: a nova tentativa ("Tentar de novo") é uma ação da pessoa
 * (research R5).
 */
export function useProductionWrite(overrides?: ConflictTextOverrides) {
  const store = useAppStore()
  const [submitting, setSubmitting] = useState(false)
  const [failure, setFailure] = useState<ProductionMessage | null>(null)
  const busyRef = useRef(false)
  const lastRef = useRef<(() => Promise<{ meta: object; payload?: unknown }>) | null>(null)

  async function run<T>(
    start: () => Promise<{ meta: object; payload?: unknown }>,
  ): Promise<Outcome<T> | null> {
    if (busyRef.current) return null
    lastRef.current = start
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
      if (!ended) setFailure(productionMessage(outcome.error, 'write', overrides))
    }
    return outcome
  }

  /** "Tentar de novo": repete a última escrita por ação consciente da pessoa (R5). */
  const retry = () => (lastRef.current ? run(lastRef.current) : Promise.resolve(null))

  return { submitting, failure, clearFailure: () => setFailure(null), run, retry }
}
