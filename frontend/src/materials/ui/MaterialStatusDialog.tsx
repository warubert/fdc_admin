'use client'

import { useEffect, useRef, useState } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { Dialog } from '../../shared/ui/Dialog'
import { buttonClass, dialogActionsClass, formErrorClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { changeMaterialStatus } from '../application/materialThunks'
import { nextStatus, type Material, type MaterialStatus } from '../domain/material'
import { selectCanManageMaterials } from '../state/materialSelectors'
import { materialErrorMessage } from './materialMessages'

const COPY: Record<MaterialStatus, { title: string; text: string; button: string }> = {
  inactive: {
    title: 'Inativar material?',
    text: 'O material continua consultável, mas não aceitará novos movimentos de estoque nem será aceito em novas fichas técnicas.',
    button: 'Inativar',
  },
  active: {
    title: 'Reativar material?',
    text: 'O material volta a aceitar movimentos de estoque e fichas técnicas.',
    button: 'Reativar',
  },
}

export interface MaterialStatusDialogProps {
  material: Material
  onClose: () => void
  /** Estado aplicado (o novo estado do material). */
  onDone: (status: MaterialStatus) => void
  /** O material não existe mais na loja (`404`). */
  onUnavailable: () => void
  /** Resultado incerto: o material precisa ser recarregado para conferência. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Confirmação de inativar ou reativar o material; um único envio por confirmação. */
export function MaterialStatusDialog({
  material,
  onClose,
  onDone,
  onUnavailable,
  onRefresh,
  returnFocusFallback,
}: MaterialStatusDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const target = nextStatus(material.status)
  const copy = COPY[target]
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
    const result = await dispatch(changeMaterialStatus({ id: material.id, status: target }))
    submittingRef.current = false
    setSubmitting(false)
    if (changeMaterialStatus.fulfilled.match(result)) {
      onDone(target)
      return
    }
    if (result.meta.discarded || !result.payload) return
    const error = result.payload
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    if (error.kind === 'not_found') {
      onUnavailable()
      return
    }
    const next = materialErrorMessage('status', error)
    setMessage(next.text)
    if (next.uncertain) onRefresh()
  }

  return (
    <Dialog
      title={copy.title}
      description={
        <>
          <strong>{material.name}</strong>. {copy.text}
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
          disabled={submitting || !canManage}
          onClick={() => void handleConfirm()}
        >
          {copy.button}
        </button>
      </div>
    </Dialog>
  )
}
