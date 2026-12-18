'use client'

import { useEffect, useRef, useState } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { Dialog } from '../../shared/ui/Dialog'
import {
  buttonClass,
  dialogActionsClass,
  fieldHintClass,
  formErrorClass,
} from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { activateProduct, archiveProduct } from '../application/productThunks'
import { needsActiveVariantHint, type Product, type ProductTransition } from '../domain/product'
import { selectCanWriteProducts } from '../state/productSelectors'
import { ACTIVE_VARIANT_HINT, productErrorMessage, type ProductMessage } from './productMessages'

const ACTIVATE_TEXT = 'O produto passa a ficar ativo no catálogo.'

const COPY: Record<ProductTransition, { title: string; text: string }> = {
  activate: { title: 'Ativar produto', text: ACTIVATE_TEXT },
  reactivate: { title: 'Reativar produto', text: ACTIVATE_TEXT },
  archive: {
    title: 'Arquivar produto',
    text: 'O produto deixa de ficar ativo. Você pode reativá-lo depois.',
  },
}

export interface ProductStatusDialogProps {
  product: Product
  transition: ProductTransition
  onClose: () => void
  onDone: (transition: ProductTransition) => void
  /** O produto não existe mais na loja (`404`). */
  onUnavailable: () => void
  /** Resultado incerto: o produto precisa ser recarregado para conferência. */
  onRefresh: () => void
  /** Ativação recusada por falta de variante ativa: abrir o formulário de variante. */
  onAddVariant: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Confirmação de ativar, reativar ou arquivar o produto; um único envio por confirmação. */
export function ProductStatusDialog({
  product,
  transition,
  onClose,
  onDone,
  onUnavailable,
  onRefresh,
  onAddVariant,
  returnFocusFallback,
}: ProductStatusDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<ProductMessage | null>(null)
  const submittingRef = useRef(false)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const canWrite = useAppSelector(selectCanWriteProducts)
  const copy = COPY[transition]

  useEffect(() => {
    if (message) (canWrite ? confirmRef : cancelRef).current?.focus()
  }, [message, canWrite])

  async function handleConfirm() {
    if (submittingRef.current || !canWrite) return
    submittingRef.current = true
    setSubmitting(true)
    setMessage(null)
    const thunk = transition === 'archive' ? archiveProduct : activateProduct
    const result = await dispatch(thunk({ productId: product.id }))
    submittingRef.current = false
    setSubmitting(false)
    if (thunk.fulfilled.match(result)) {
      onDone(transition)
      return
    }
    // Resposta de outra loja ou de uma sessão encerrada: nada a mostrar aqui.
    if (result.meta.discarded || !result.payload) return
    const error = result.payload
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    if (error.kind === 'not_found') {
      onUnavailable()
      return
    }
    const next = productErrorMessage(transition === 'archive' ? 'archive' : 'activate', error)
    setMessage(next)
    if (next.uncertain) onRefresh()
  }

  return (
    <Dialog
      title={copy.title}
      description={
        <>
          <strong>{product.name}</strong>. {copy.text}
        </>
      }
      onRequestClose={() => {
        if (!submittingRef.current) onClose()
      }}
      initialFocusRef={cancelRef}
      returnFocusFallback={returnFocusFallback}
    >
      {needsActiveVariantHint(product, transition) && (
        <p className={fieldHintClass}>{ACTIVE_VARIANT_HINT}</p>
      )}
      {message && (
        <div className="flex flex-col items-start gap-2">
          <p className={formErrorClass} role="alert">
            {message.text}
          </p>
          {message.action === 'add_variant' && (
            <button type="button" className={buttonClass({ size: 'sm' })} onClick={onAddVariant}>
              Adicionar variante
            </button>
          )}
        </div>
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
          className={buttonClass({ variant: transition === 'archive' ? 'danger' : 'primary' })}
          disabled={submitting || !canWrite}
          onClick={() => void handleConfirm()}
        >
          {copy.title}
        </button>
      </div>
    </Dialog>
  )
}
