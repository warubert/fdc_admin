'use client'

import { useRef, useState, type ReactNode } from 'react'
import { Dialog } from '../../shared/ui/Dialog'
import { buttonClass, dialogActionsClass, formErrorClass } from '../../shared/ui/styles'

/** Confirmação de uma ação; um envio por confirmação e a recusa fica no diálogo. */
export function ConfirmActionDialog({
  title,
  description,
  confirmLabel,
  danger = true,
  onConfirm,
  onClose,
}: {
  title: string
  description?: ReactNode
  confirmLabel: string
  danger?: boolean
  /** Resolve a mensagem de recusa, ou `null` quando não há o que mostrar. */
  onConfirm: () => Promise<string | null>
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const running = useRef(false)
  const cancelRef = useRef<HTMLButtonElement>(null)

  async function confirm() {
    if (running.current) return
    running.current = true
    setBusy(true)
    setMessage(null)
    const refusal = await onConfirm()
    running.current = false
    setBusy(false)
    setMessage(refusal)
  }

  return (
    <Dialog
      title={title}
      description={description}
      initialFocusRef={cancelRef}
      onRequestClose={() => {
        if (!running.current) onClose()
      }}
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
          disabled={busy}
          onClick={onClose}
        >
          Cancelar
        </button>
        <button
          type="button"
          className={buttonClass({ variant: danger ? 'danger' : 'primary' })}
          disabled={busy}
          aria-busy={busy || undefined}
          onClick={() => void confirm()}
        >
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  )
}
