'use client'

import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { restoreSession } from '../application/thunks'
import { selectRestoreStatus, selectSessionStatus } from '../state/selectors'

/**
 * Tenta, uma vez por carregamento da página, restaurar a sessão pelo cookie HttpOnly de
 * refresh (ADR-014). Devolve `true` enquanto a tentativa não terminou.
 */
export function useSessionRestore(): boolean {
  const dispatch = useAppDispatch()
  const sessionStatus = useAppSelector(selectSessionStatus)
  const restore = useAppSelector(selectRestoreStatus)
  const pending = sessionStatus === 'anonymous' && restore === 'pending'

  useEffect(() => {
    // O thunk tem `condition`: despachos repetidos (Strict Mode) não chamam a API de novo.
    if (pending) void dispatch(restoreSession())
  }, [pending, dispatch])

  return sessionStatus === 'anonymous' && restore !== 'done'
}
