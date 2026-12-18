'use client'

import { useEffect, useRef, useState } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { Dialog } from '../../shared/ui/Dialog'
import { buttonClass, dialogActionsClass, formErrorClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { deleteMaterialCategory } from '../application/materialCategoryThunks'
import type { MaterialCategory } from '../domain/materialCategory'
import { selectCanManageMaterials } from '../state/materialSelectors'
import { materialErrorMessage } from './materialMessages'

export interface DeleteMaterialCategoryDialogProps {
  category: MaterialCategory
  onClose: () => void
  onDeleted: () => void
  /** A categoria já não existe na loja. */
  onGone: () => void
  /** Resultado incerto: a lista precisa ser recarregada para conferência. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Confirmação de exclusão com o nome da categoria; um único envio por confirmação. */
export function DeleteMaterialCategoryDialog({
  category,
  onClose,
  onDeleted,
  onGone,
  onRefresh,
  returnFocusFallback,
}: DeleteMaterialCategoryDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const submittingRef = useRef(false)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const canManage = useAppSelector(selectCanManageMaterials)

  useEffect(() => {
    if (message) (canManage ? confirmRef : cancelRef).current?.focus()
  }, [message, canManage])

  async function handleConfirm() {
    if (submittingRef.current || !canManage) return
    submittingRef.current = true
    setSubmitting(true)
    setMessage(null)
    const result = await dispatch(deleteMaterialCategory({ id: category.id }))
    submittingRef.current = false
    setSubmitting(false)
    if (deleteMaterialCategory.fulfilled.match(result)) {
      onDeleted()
      return
    }
    if (result.meta.discarded || !result.payload) return
    const error = result.payload
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    if (error.kind === 'not_found') {
      onGone()
      return
    }
    const next = materialErrorMessage('category_delete', error)
    setMessage(next.text)
    if (next.uncertain) onRefresh()
  }

  return (
    <Dialog
      title={`Excluir a categoria ${category.name}?`}
      description="Esta ação não pode ser desfeita."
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
          disabled={submitting || !canManage}
          onClick={() => void handleConfirm()}
        >
          Excluir
        </button>
      </div>
    </Dialog>
  )
}
