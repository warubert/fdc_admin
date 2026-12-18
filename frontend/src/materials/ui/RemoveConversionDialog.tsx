'use client'

import { useEffect, useRef, useState } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { Dialog } from '../../shared/ui/Dialog'
import { buttonClass, dialogActionsClass, formErrorClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { removeConversion } from '../application/materialThunks'
import type { Conversion } from '../domain/conversion'
import { UNIT_LABELS } from '../domain/unit'
import { selectCanManageMaterials } from '../state/materialSelectors'
import { materialErrorMessage } from './materialMessages'

export interface RemoveConversionDialogProps {
  materialId: string
  conversion: Conversion
  onClose: () => void
  onDone: () => void
  /** O material não existe mais na loja (`404`). */
  onUnavailable: () => void
  /** Resultado incerto: o material precisa ser recarregado para conferência. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Confirmação de remoção da unidade; a recusa por uso mantém a conversão. */
export function RemoveConversionDialog({
  materialId,
  conversion,
  onClose,
  onDone,
  onUnavailable,
  onRefresh,
  returnFocusFallback,
}: RemoveConversionDialogProps) {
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
    const result = await dispatch(
      removeConversion({ id: materialId, unitCode: conversion.unitCode }),
    )
    submittingRef.current = false
    setSubmitting(false)
    if (removeConversion.fulfilled.match(result)) {
      onDone()
      return
    }
    if (result.meta.discarded || !result.payload) return
    const error = result.payload
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    if (error.kind === 'not_found') {
      onUnavailable()
      return
    }
    const next = materialErrorMessage('remove', error)
    setMessage(next.text)
    if (next.uncertain) onRefresh()
  }

  return (
    <Dialog
      title={`Remover a unidade ${UNIT_LABELS[conversion.unitCode]}?`}
      description="Movimentos e fichas técnicas não poderão mais usar esta unidade."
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
          Remover
        </button>
      </div>
    </Dialog>
  )
}
