'use client'

import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { endSession, renewSession } from '../application/thunks'
import { isRenewalDue, isSessionExpired, nextRenewalDelay } from '../domain/session'
import { selectSessionExpiresAt } from '../state/selectors'

/** Intervalo entre tentativas de renovação após falha transitória (rede, 5xx). */
export const RENEW_RETRY_MS = 15 * 1000

/**
 * Renova o token de acesso um minuto antes de `expiresAt` pelo cookie de refresh (ADR-014),
 * mesmo sem novas requisições. Se o servidor recusar, a sessão termina como expirada; após
 * falha transitória, tenta de novo até `expiresAt` e então encerra. Usa temporizadores
 * encadeados de no máximo 24 h e verifica de novo quando a aba volta a ficar visível.
 */
export function SessionExpiryWatcher() {
  const dispatch = useAppDispatch()
  const expiresAt = useAppSelector(selectSessionExpiresAt)

  useEffect(() => {
    if (expiresAt === null) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let active = true
    let renewing = false

    const schedule = (delay: number) => {
      clearTimeout(timer)
      timer = setTimeout(() => void check(), delay)
    }

    const check = async () => {
      if (!active || renewing) return
      const now = Date.now()
      if (!isRenewalDue(expiresAt, now)) {
        schedule(nextRenewalDelay(expiresAt, now))
        return
      }
      renewing = true
      // Com sucesso, `expiresAt` muda e o efeito recomeça com o novo prazo.
      const outcome = await dispatch(renewSession({ reason: 'expired' }))
      renewing = false
      if (!active || outcome !== 'retry') return
      const remaining = expiresAt * 1000 - Date.now()
      if (isSessionExpired(expiresAt, Date.now())) {
        dispatch(endSession({ reason: 'expired' }))
        return
      }
      schedule(Math.min(RENEW_RETRY_MS, remaining))
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void check()
    }

    void check()
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      active = false
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [dispatch, expiresAt])

  return null
}
