'use client'

import { useRef, useState } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { useAppStore } from '../../store/hooks'
import { outcomeOf, type Outcome } from './outcome'
import {
  engineeringErrorMessage,
  type EngineeringMessage,
  type EngineeringOperation,
} from './specificationMessages'

/**
 * Envio de uma escrita de diálogo: um envio por vez (duplo clique ignorado), `aria-busy` e a
 * mensagem da recusa. Nunca repete a escrita; `reload` aponta o botão "Recarregar versão".
 */
export function useWriteAction() {
  const store = useAppStore()
  const [submitting, setSubmitting] = useState(false)
  const [failure, setFailure] = useState<EngineeringMessage | null>(null)
  const busyRef = useRef(false)

  async function run<T>(
    operation: EngineeringOperation,
    start: () => Promise<{ meta: object; payload?: unknown }>,
  ): Promise<Outcome<T> | null> {
    if (busyRef.current) return null
    busyRef.current = true
    setSubmitting(true)
    setFailure(null)
    const outcome = outcomeOf<T>(await start())
    busyRef.current = false
    setSubmitting(false)
    if (outcome.kind === 'failed') {
      const { error } = outcome
      // Sessão encerrada pela renovação recusada: o SessionGate leva ao login, sem mensagem.
      if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return outcome
      setFailure(engineeringErrorMessage(operation, error))
    }
    return outcome
  }

  return { submitting, failure, clearFailure: () => setFailure(null), run }
}
