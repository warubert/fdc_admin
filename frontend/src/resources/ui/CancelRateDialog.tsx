'use client'

import { useEffect, useRef, useState } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { Dialog } from '../../shared/ui/Dialog'
import { buttonClass, dialogActionsClass, formErrorClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppStore } from '../../store/hooks'
import { cancelRate } from '../application/rateThunks'
import { formatCivilDate } from '../domain/civilDate'
import type { Rate, RateOwner } from '../domain/rate'
import { outcomeOf } from './outcome'
import { resourceErrorMessage } from './resourceMessages'

export interface CancelRateDialogProps {
  owner: RateOwner
  rate: Rate
  onClose: () => void
  onDone: () => void
  /** O recurso ou a taxa não existe mais na loja (`404`). */
  onUnavailable: () => void
  /** Recusa ou resultado incerto: o histórico precisa ser recarregado. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Confirmação de cancelamento de uma taxa futura; a taxa continua no histórico. */
export function CancelRateDialog({
  owner,
  rate,
  onClose,
  onDone,
  onUnavailable,
  onRefresh,
  returnFocusFallback,
}: CancelRateDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const submittingRef = useRef(false)
  const backRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (message) confirmRef.current?.focus()
  }, [message])

  async function handleConfirm() {
    if (submittingRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    setMessage(null)
    const outcome = outcomeOf(await dispatch(cancelRate({ owner, rateId: rate.id })))
    submittingRef.current = false
    setSubmitting(false)
    if (outcome.kind === 'done') {
      onDone()
      return
    }
    if (outcome.kind === 'discarded') return
    const { error } = outcome
    // Sessão encerrada pela renovação recusada: o SessionGate leva ao login, sem mensagem.
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    if (error.kind === 'not_found') {
      onUnavailable()
      return
    }
    setMessage(resourceErrorMessage('rate_cancel', error).text)
    onRefresh()
  }

  return (
    <Dialog
      title="Cancelar taxa?"
      description={`A taxa de ${formatCivilDate(rate.effectiveFrom)} continuará no histórico como cancelada.`}
      onRequestClose={() => {
        if (!submittingRef.current) onClose()
      }}
      initialFocusRef={backRef}
      returnFocusFallback={returnFocusFallback}
    >
      {message && (
        <p className={formErrorClass} role="alert">
          {message}
        </p>
      )}
      <div className={dialogActionsClass}>
        <button
          ref={backRef}
          type="button"
          className={buttonClass()}
          disabled={submitting}
          onClick={onClose}
        >
          Voltar
        </button>
        <button
          ref={confirmRef}
          type="button"
          className={buttonClass({ variant: 'danger' })}
          disabled={submitting}
          onClick={() => void handleConfirm()}
        >
          Confirmar cancelamento
        </button>
      </div>
    </Dialog>
  )
}
