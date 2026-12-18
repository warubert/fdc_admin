'use client'

import { useEffect, useRef, useState } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { Dialog } from '../../shared/ui/Dialog'
import { buttonClass, dialogActionsClass, formErrorClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { deleteCategory } from '../application/categoryThunks'
import type { Category } from '../domain/category'
import { selectCanWriteCategories } from '../state/categorySelectors'
import { categoryErrorMessage } from './categoryMessages'

export interface DeleteCategoryDialogProps {
  category: Category
  onClose: () => void
  onDeleted: () => void
  /** A categoria já não existe na loja. */
  onGone: () => void
  /** Resultado incerto: a página e o índice precisam ser recarregados para conferência. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Confirmação de exclusão com o nome da categoria; um único envio por confirmação. */
export function DeleteCategoryDialog({
  category,
  onClose,
  onDeleted,
  onGone,
  onRefresh,
  returnFocusFallback,
}: DeleteCategoryDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const submittingRef = useRef(false)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  // Escrita retirada com o diálogo aberto (403): mantém a mensagem, sem permitir confirmar.
  const canWrite = useAppSelector(selectCanWriteCategories)
  // Após uma recusa, o foco volta ao botão de confirmar (estava desabilitado no envio) ou,
  // sem escrita, a "Cancelar".
  useEffect(() => {
    if (message) (canWrite ? confirmRef : cancelRef).current?.focus()
  }, [message, canWrite])

  async function handleConfirm() {
    if (submittingRef.current || !canWrite) return
    submittingRef.current = true
    setSubmitting(true)
    setMessage(null)
    const result = await dispatch(deleteCategory({ id: category.id }))
    submittingRef.current = false
    setSubmitting(false)
    if (deleteCategory.fulfilled.match(result)) {
      onDeleted()
      return
    }
    // Resposta de outra loja ou de uma sessão encerrada: nada a mostrar aqui.
    if (result.meta.discarded || !result.payload) return
    const error = result.payload
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    if (error.kind === 'not_found') {
      onGone()
      return
    }
    const next = categoryErrorMessage('delete', error)
    setMessage(next.text)
    if (next.uncertain) onRefresh()
  }

  return (
    <Dialog
      title="Excluir categoria"
      description={
        <>
          A categoria <strong>{category.name}</strong> será excluída. Esta ação não pode ser
          desfeita.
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
          Excluir categoria
        </button>
      </div>
    </Dialog>
  )
}
