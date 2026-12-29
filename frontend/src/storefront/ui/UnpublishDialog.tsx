'use client'

import { useEffect, useRef, useState } from 'react'
import { selectIsAuthenticated, selectIsSwitchingTenant } from '../../identity/state/selectors'
import { Dialog } from '../../shared/ui/Dialog'
import { buttonClass, dialogActionsClass, formErrorClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { unpublishProduct } from '../application/publicationThunks'
import { selectCanManageStorefront } from '../state/storefrontSelectors'
import { storefrontErrorMessage } from './storefrontMessages'

export interface UnpublishDialogProps {
  productId: string
  productName: string
  onClose: () => void
  onDone: () => void
  /** O estado mostrado já não vale (`409`): quem abriu mostra a mensagem e relê. */
  onRefused: (message: string) => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Confirmação da retirada; um único envio por confirmação. */
export function UnpublishDialog({
  productId,
  productName,
  onClose,
  onDone,
  onRefused,
  returnFocusFallback,
}: UnpublishDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const canManage = useAppSelector(selectCanManageStorefront)
  const switching = useAppSelector(selectIsSwitchingTenant)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const submittingRef = useRef(false)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const blocked = !canManage || switching

  // Após uma falha, o foco volta a um botão (os dois ficam desabilitados durante a chamada).
  useEffect(() => {
    if (message) (canManage ? confirmRef : cancelRef).current?.focus()
  }, [message, canManage])

  async function handleConfirm() {
    if (submittingRef.current || blocked) return
    submittingRef.current = true
    setSubmitting(true)
    setMessage(null)
    const result = await dispatch(unpublishProduct({ productId }))
    submittingRef.current = false
    setSubmitting(false)
    if (unpublishProduct.fulfilled.match(result)) {
      onDone()
      return
    }
    // Resposta de outra loja ou de uma sessão encerrada: nada a mostrar aqui.
    if (result.meta.discarded || !result.payload) return
    const error = result.payload
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    if (error.kind === 'conflict') {
      onRefused(storefrontErrorMessage(error))
      return
    }
    setMessage(storefrontErrorMessage(error))
  }

  return (
    <Dialog
      title="Retirar da vitrine?"
      description={
        <>
          <strong className="wrap-anywhere">{productName}</strong> deixa de aparecer na loja
          pública. Você pode publicá-lo de novo depois.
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
          className={buttonClass({ variant: 'danger' })}
          disabled={submitting || blocked}
          aria-busy={submitting || undefined}
          onClick={() => void handleConfirm()}
        >
          Retirar
        </button>
      </div>
    </Dialog>
  )
}
