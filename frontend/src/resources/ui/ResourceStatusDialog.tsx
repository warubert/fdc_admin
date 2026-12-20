'use client'

import { useEffect, useRef, useState } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { Dialog } from '../../shared/ui/Dialog'
import { buttonClass, dialogActionsClass, formErrorClass } from '../../shared/ui/styles'
import { useAppStore } from '../../store/hooks'
import type { ResourceStatus } from '../domain/resource'
import type { Outcome } from './outcome'
import { resourceErrorMessage, type StatusCopy } from './resourceMessages'

export interface ResourceStatusDialogProps {
  /** Nome do recurso, exibido no texto da confirmação. */
  name: string
  /** Estado que a confirmação aplica. */
  target: ResourceStatus
  copy: Record<ResourceStatus, StatusCopy>
  /** Permissão de escrita do recurso (centros e máquinas, funções ou colaboradores). */
  canManage: boolean
  /** Faz a mudança (um único envio por confirmação) e devolve o resultado. */
  perform: () => Promise<Outcome>
  onClose: () => void
  onDone: (status: ResourceStatus) => void
  /** O recurso não existe mais na loja (`404`). */
  onUnavailable: () => void
  /** Resultado incerto: os dados precisam ser recarregados para conferência. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Confirmação genérica de inativar ou reativar; o texto de consequências vem de `copy`. */
export function ResourceStatusDialog({
  name,
  target,
  copy,
  canManage,
  perform,
  onClose,
  onDone,
  onUnavailable,
  onRefresh,
  returnFocusFallback,
}: ResourceStatusDialogProps) {
  const store = useAppStore()
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const submittingRef = useRef(false)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const text = copy[target]
  // A gestão pode ter sido retirada com o diálogo aberto: nada é enviado.
  const allowed = canManage

  useEffect(() => {
    if (message) (allowed ? confirmRef : cancelRef).current?.focus()
  }, [message, allowed])

  async function handleConfirm() {
    if (submittingRef.current || !allowed) return
    submittingRef.current = true
    setSubmitting(true)
    setMessage(null)
    const outcome = await perform()
    submittingRef.current = false
    setSubmitting(false)
    if (outcome.kind === 'done') {
      onDone(target)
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
    const next = resourceErrorMessage('status', error)
    setMessage(next.text)
    if (next.uncertain) onRefresh()
  }

  return (
    <Dialog
      title={text.title}
      description={
        <>
          <strong>{name}</strong>. {text.text}
        </>
      }
      onRequestClose={() => {
        if (!submittingRef.current) onClose()
      }}
      initialFocusRef={cancelRef}
      returnFocusFallback={returnFocusFallback}
    >
      {message && (
        <p className={formErrorClass} role="alert">
          {message}
        </p>
      )}
      <div className={dialogActionsClass}>
        <button
          ref={cancelRef}
          type="button"
          className={buttonClass()}
          disabled={submitting}
          onClick={onClose}
        >
          Cancelar
        </button>
        <button
          ref={confirmRef}
          type="button"
          className={buttonClass({ variant: target === 'inactive' ? 'danger' : 'primary' })}
          disabled={submitting || !allowed}
          onClick={() => void handleConfirm()}
        >
          {text.button}
        </button>
      </div>
    </Dialog>
  )
}
