'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRateLimitCountdown } from '../../identity/ui/useRateLimitCountdown'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { useAppSelector } from '../../store/hooks'
import type { GatewayError } from '../application/gatewayThunk'
import { toResult, type ThunkOutcome } from './useAction'

/**
 * Leitura ao abrir a tela (e quando `load` muda). `ready` só depois da resposta deste pedido, para
 * o formulário nunca nascer de um dado antigo. Nada é consultado durante a troca de loja.
 */
export function useLoad<E extends GatewayError>(load: () => PromiseLike<ThunkOutcome>) {
  const switching = useAppSelector(selectIsSwitchingTenant)
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<{ key: unknown; attempt: number; error: E | null } | null>(
    null,
  )

  useEffect(() => {
    if (switching) return
    let active = true
    void load().then((outcome) => {
      const result = toResult<unknown, E>(outcome)
      // Descartada: a troca de loja remonta a tela.
      if (!active || (!result.ok && !result.error)) return
      setState({ key: load, attempt, error: result.ok ? null : result.error })
    })
    return () => {
      active = false
    }
  }, [load, attempt, switching])

  const current = state !== null && state.key === load && state.attempt === attempt
  const error = current ? state.error : null
  const waiting = useRateLimitCountdown(error?.retryUntil ?? null)
  const reload = useCallback(() => setAttempt((count) => count + 1), [])

  return { loading: !current, ready: current && !error, error, waiting, reload }
}
