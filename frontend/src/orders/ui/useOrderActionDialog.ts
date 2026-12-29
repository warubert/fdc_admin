import { useContext, useEffect, useRef, useState } from 'react'
import { selectIsAuthenticated, selectIsSwitchingTenant } from '../../identity/state/selectors'
import { UnsavedChangesContext } from '../../identity/ui/unsavedChangesContext'
import { useAppSelector, useAppStore } from '../../store/hooks'
import type { OrderError } from '../domain/order'
import { selectCanManageOrders } from '../state/ordersSelectors'
import { useOrderBlocked } from './useOrderBlocked'

interface ThunkOutcome {
  meta: { requestStatus: 'fulfilled' | 'rejected'; discarded?: boolean }
  payload?: unknown
}

/**
 * Comportamento comum dos diálogos de ação: um envio por vez, erro dentro do diálogo, bloqueio
 * sem permissão, durante a troca de loja ou a espera de um `429`, e confirmação de descarte.
 */
export function useOrderActionDialog(dirty: boolean, onClose: () => void) {
  const store = useAppStore()
  const canManage = useAppSelector(selectCanManageOrders)
  const switching = useAppSelector(selectIsSwitchingTenant)
  const waiting = useOrderBlocked()
  const { setDirty, confirmDiscard } = useContext(UnsavedChangesContext)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<OrderError | null>(null)
  const submittingRef = useRef(false)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const dirtyId = 'order-action-dialog'

  useEffect(() => {
    setDirty(dirtyId, dirty)
    return () => setDirty(dirtyId, false)
  }, [dirty, setDirty])

  // Após uma falha, o foco volta a um botão (ambos ficam desabilitados durante a chamada).
  useEffect(() => {
    if (!error) return
    const submit = submitRef.current
    ;(submit && !submit.disabled ? submit : cancelRef.current)?.focus()
  }, [error])

  async function requestClose() {
    if (submittingRef.current) return
    if (!dirty || (await confirmDiscard())) onClose()
  }

  /** `true` no sucesso; erros que não cabem no diálogo ficam com `onError`. */
  async function send(
    call: () => Promise<ThunkOutcome>,
    onError?: (error: OrderError) => boolean,
  ): Promise<boolean> {
    if (submittingRef.current || !canManage || switching || waiting) return false
    submittingRef.current = true
    setSubmitting(true)
    setError(null)
    const result = await call()
    submittingRef.current = false
    setSubmitting(false)
    if (result.meta.requestStatus === 'fulfilled') {
      setDirty(dirtyId, false)
      return true
    }
    // Resposta de outra loja ou de uma sessão encerrada: nada a mostrar aqui.
    if (result.meta.discarded) return false
    const failure = (result.payload as OrderError | undefined) ?? { kind: 'unexpected' }
    if (failure.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return false
    if (onError?.(failure)) return false
    setError(failure)
    return false
  }

  return {
    error,
    submitting,
    blocked: !canManage || switching || waiting,
    submitRef,
    cancelRef,
    requestClose,
    send,
  }
}
