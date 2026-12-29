'use client'

import { useCallback, useRef, useState } from 'react'
import { useRateLimitCountdown } from '../../identity/ui/useRateLimitCountdown'
import type { GatewayError } from '../application/gatewayThunk'

/** O que o `dispatch` de um thunk de gateway devolve. */
export interface ThunkOutcome {
  payload?: unknown
  meta: { requestStatus: string; discarded?: boolean }
}

export type ActionResult<T, E> = { ok: true; value: T } | { ok: false; error: E | null }

/** `error: null`: resposta descartada (outra loja ou sessão); não há o que mostrar. */
export function toResult<T, E>(outcome: ThunkOutcome): ActionResult<T, E> {
  if (outcome.meta.requestStatus === 'fulfilled') return { ok: true, value: outcome.payload as T }
  return { ok: false, error: outcome.meta.discarded ? null : ((outcome.payload as E) ?? null) }
}

/**
 * Uma ação de escrita por vez: ocupado, último erro e a espera de um `429`. Nada é repetido
 * automaticamente.
 */
export function useAction<E extends GatewayError>() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<E | null>(null)
  const running = useRef(false)
  const waiting = useRateLimitCountdown(error?.retryUntil ?? null)

  const run = useCallback(
    async <T>(action: () => PromiseLike<ThunkOutcome>): Promise<ActionResult<T, E>> => {
      if (running.current) return { ok: false, error: null }
      running.current = true
      setBusy(true)
      setError(null)
      const result = toResult<T, E>(await action())
      running.current = false
      setBusy(false)
      if (!result.ok) setError(result.error)
      return result
    },
    [],
  )

  const clear = useCallback(() => setError(null), [])

  return { busy, error, waiting, blocked: busy || waiting > 0, run, clear }
}
