'use client'

import { useEffect, useRef, useState } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { formatCost } from '../../shared/domain/decimalDisplay'
import { formatDateText } from '../../shared/domain/dateText'
import { Dialog } from '../../shared/ui/Dialog'
import { buttonClass, dialogActionsClass, formErrorClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppStore } from '../../store/hooks'
import { cancelOverheadRate } from '../application/overheadRateThunks'
import type { OverheadRate } from '../domain/overheadRate'
import { overheadErrorMessage } from './overheadMessages'
import { overheadOutcomeOf } from './overheadOutcome'

export interface CancelOverheadRateDialogProps {
  rate: OverheadRate
  onClose: () => void
  onDone: () => void
  /** Recusa ou resultado incerto: o histórico precisa ser recarregado. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Confirmação de cancelamento de uma taxa futura; a taxa continua no histórico. */
export function CancelOverheadRateDialog({
  rate,
  onClose,
  onDone,
  onRefresh,
  returnFocusFallback,
}: CancelOverheadRateDialogProps) {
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
    const outcome = overheadOutcomeOf(await dispatch(cancelOverheadRate({ rateId: rate.id })))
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
    setMessage(overheadErrorMessage('cancel', error).text)
    onRefresh()
  }

  return (
    <Dialog
      title="Cancelar taxa?"
      description={`Cancelar a taxa de R$ ${formatCost(rate.hourlyRate)} que começaria em ${formatDateText(rate.effectiveFrom)}?`}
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
          Cancelar taxa
        </button>
      </div>
    </Dialog>
  )
}
