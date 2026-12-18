'use client'

import { useEffect, useRef, useState } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { Dialog } from '../../shared/ui/Dialog'
import { buttonClass, dialogActionsClass, formErrorClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { archiveVariant } from '../application/variantThunks'
import type { Variant } from '../domain/variant'
import { selectCanWriteProducts } from '../state/productSelectors'
import { variantErrorMessage } from './variantMessages'

export interface ArchiveVariantDialogProps {
  variant: Variant
  onClose: () => void
  onArchived: () => void
  /** Resultado incerto: produto e variantes precisam ser recarregados. */
  onRefresh: () => void
  /** A variante não existe mais (`404`): a página fecha a confirmação e avisa. */
  onUnavailable: (message: string) => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Confirmação de arquivamento com o SKU; irreversível no painel (FR-019). */
export function ArchiveVariantDialog({
  variant,
  onClose,
  onArchived,
  onRefresh,
  onUnavailable,
  returnFocusFallback,
}: ArchiveVariantDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const submittingRef = useRef(false)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const canWrite = useAppSelector(selectCanWriteProducts)

  useEffect(() => {
    if (message) (canWrite ? confirmRef : cancelRef).current?.focus()
  }, [message, canWrite])

  async function handleConfirm() {
    if (submittingRef.current || !canWrite) return
    submittingRef.current = true
    setSubmitting(true)
    setMessage(null)
    const result = await dispatch(archiveVariant({ variantId: variant.id }))
    submittingRef.current = false
    setSubmitting(false)
    if (archiveVariant.fulfilled.match(result)) {
      onArchived()
      return
    }
    if (result.meta.discarded || !result.payload) return
    const error = result.payload
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    const next = variantErrorMessage('archive', error)
    if (error.kind === 'not_found') {
      onUnavailable(next.text)
      return
    }
    setMessage(next.text)
    if (next.uncertain) onRefresh()
  }

  return (
    <Dialog
      title="Arquivar variante"
      description={
        <>
          A variante <strong className="font-mono">{variant.sku}</strong> será arquivada. Esta ação
          não pode ser desfeita no painel. O SKU continua reservado e o preço é preservado.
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
          disabled={submitting || !canWrite}
          onClick={() => void handleConfirm()}
        >
          Arquivar variante
        </button>
      </div>
    </Dialog>
  )
}
