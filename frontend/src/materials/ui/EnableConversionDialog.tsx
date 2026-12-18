'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { Dialog } from '../../shared/ui/Dialog'
import {
  buttonClass,
  dialogActionsClass,
  fieldClass,
  fieldErrorClass,
  formErrorClass,
  inputClass,
  labelClass,
} from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { enableConversion } from '../application/materialThunks'
import { isUnitCode, UNIT_LABELS, type Unit, type UnitCode } from '../domain/unit'
import { selectCanManageMaterials } from '../state/materialSelectors'
import { materialErrorMessage } from './materialMessages'

export interface EnableConversionDialogProps {
  materialId: string
  /** Unidades compatíveis ainda não habilitadas. */
  units: readonly Unit[]
  onClose: () => void
  onDone: () => void
  /** O material não existe mais na loja (`404`). */
  onUnavailable: () => void
  /** Recusa por `409`/`422` ou resultado incerto: consultar o material de novo. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Habilita uma unidade compatível; envia só o código (o fator é do servidor). */
export function EnableConversionDialog({
  materialId,
  units,
  onClose,
  onDone,
  onUnavailable,
  onRefresh,
  returnFocusFallback,
}: EnableConversionDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const [chosen, setChosen] = useState<UnitCode | null>(null)
  const [required, setRequired] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const selectRef = useRef<HTMLSelectElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const canManage = useAppSelector(selectCanManageMaterials)
  const ids = { unit: useId(), unitError: useId() }
  // A escolha só vale enquanto a unidade continua compatível (o material pode ser recarregado).
  const unitCode =
    chosen && units.some((unit) => unit.code === chosen) ? chosen : (units[0]?.code ?? null)

  useEffect(() => {
    if (message) (canManage ? submitRef : cancelRef).current?.focus()
  }, [message, canManage])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canManage) return
    if (!unitCode) {
      setRequired(true)
      selectRef.current?.focus()
      return
    }
    setRequired(false)
    setMessage(null)
    submittingRef.current = true
    setSubmitting(true)
    const result = await dispatch(enableConversion({ id: materialId, unitCode }))
    submittingRef.current = false
    setSubmitting(false)
    if (enableConversion.fulfilled.match(result)) {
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
    const next = materialErrorMessage('enable', error)
    setMessage(next.text)
    if (next.uncertain || error.kind === 'conflict' || error.kind === 'validation') onRefresh()
  }

  return (
    <Dialog
      title="Habilitar unidade"
      onRequestClose={() => {
        if (!submittingRef.current) onClose()
      }}
      initialFocusRef={selectRef}
      returnFocusFallback={returnFocusFallback}
    >
      <form
        className="flex flex-col gap-3.5"
        onSubmit={handleSubmit}
        aria-busy={submitting}
        noValidate
      >
        <div className={fieldClass}>
          <label htmlFor={ids.unit} className={labelClass}>
            Unidade
          </label>
          <select
            ref={selectRef}
            id={ids.unit}
            className={inputClass}
            value={unitCode ?? ''}
            aria-invalid={required ? true : undefined}
            aria-describedby={required ? ids.unitError : undefined}
            onChange={(event) =>
              setChosen(isUnitCode(event.target.value) ? event.target.value : null)
            }
          >
            {units.map((unit) => (
              <option key={unit.code} value={unit.code}>
                {UNIT_LABELS[unit.code]}
              </option>
            ))}
          </select>
          {required && (
            <p id={ids.unitError} className={fieldErrorClass}>
              Escolha a unidade.
            </p>
          )}
        </div>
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
            ref={submitRef}
            type="submit"
            className={buttonClass({ variant: 'primary' })}
            disabled={submitting || !canManage}
          >
            Habilitar
          </button>
        </div>
      </form>
    </Dialog>
  )
}
