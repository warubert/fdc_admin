'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { useConfirmDiscard, useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { Dialog } from '../../shared/ui/Dialog'
import {
  buttonClass,
  dialogActionsClass,
  fieldClass,
  fieldErrorClass,
  fieldHintClass,
  formErrorClass,
  inputClass,
  labelClass,
} from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { setMaterialUnitCost } from '../application/materialThunks'
import type { Material } from '../domain/material'
import { UNIT_SYMBOLS } from '../domain/unit'
import {
  parseUnitCostInput,
  toUnitCostInputValue,
  type UnitCost,
  type UnitCostInputError,
} from '../domain/unitCost'
import { selectCanManageMaterials } from '../state/materialSelectors'
import {
  materialErrorMessage,
  UNIT_COST_HINT,
  UNIT_COST_REPLACED_HINT,
  unitCostFieldMessage,
} from './materialMessages'

export interface MaterialUnitCostDialogProps {
  material: Material
  onClose: () => void
  /** Custo gravado (`null` = removido); a página recarrega o material. */
  onSaved: (unitCost: UnitCost | null) => void
  /** O material não existe mais na loja (`404`). */
  onUnavailable: () => void
  /** Resultado incerto: o material precisa ser recarregado para conferência. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Edição manual do custo unitário; em branco remove o custo. Um envio por confirmação. */
export function MaterialUnitCostDialog({
  material,
  onClose,
  onSaved,
  onUnavailable,
  onRefresh,
  returnFocusFallback,
}: MaterialUnitCostDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const canManage = useAppSelector(selectCanManageMaterials)
  const initial = material.unitCost === null ? '' : toUnitCostInputValue(material.unitCost)
  const [text, setText] = useState(initial)
  const [fieldError, setFieldError] = useState<UnitCostInputError | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [rejections, setRejections] = useState(0)
  const submittingRef = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const prefix = useId()
  const id = (name: string) => `${prefix}-${name}`
  const dirty = text !== initial
  const symbol = UNIT_SYMBOLS[material.baseUnit]

  useUnsavedChanges(dirty)

  useEffect(() => {
    if (rejections > 0) inputRef.current?.focus()
  }, [rejections])

  useEffect(() => {
    if (message) (canManage ? submitRef : cancelRef).current?.focus()
  }, [message, canManage])

  async function requestClose() {
    if (submittingRef.current) return
    if (!dirty || (await confirmDiscard())) onClose()
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canManage) return
    let unitCost: UnitCost | null = null
    if (text.trim() !== '') {
      const parsed = parseUnitCostInput(text)
      if (!parsed.ok) {
        setFieldError(parsed.error)
        setRejections((count) => count + 1)
        return
      }
      unitCost = parsed.unitCost
    }
    void send(unitCost)
  }

  async function send(unitCost: UnitCost | null) {
    submittingRef.current = true
    setSubmitting(true)
    setMessage(null)
    const result = await dispatch(setMaterialUnitCost({ id: material.id, unitCost }))
    submittingRef.current = false
    setSubmitting(false)
    if (setMaterialUnitCost.fulfilled.match(result)) {
      onSaved(unitCost)
      return
    }
    if (result.meta.discarded || !result.payload) return
    const error = result.payload
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    if (error.kind === 'not_found') {
      onUnavailable()
      return
    }
    const next = materialErrorMessage('unit_cost', error)
    setMessage(next.text)
    if (next.uncertain) onRefresh()
  }

  const errorText = fieldError ? unitCostFieldMessage(fieldError) : null

  return (
    <Dialog
      title="Editar custo unitário"
      description={material.name}
      onRequestClose={() => void requestClose()}
      initialFocusRef={inputRef}
      returnFocusFallback={returnFocusFallback}
    >
      <form
        className="flex flex-col gap-3.5"
        onSubmit={handleSubmit}
        aria-busy={submitting}
        noValidate
      >
        <div className={fieldClass}>
          <label htmlFor={id('custo')} className={labelClass}>
            Custo unitário (R$ por {symbol})
          </label>
          <input
            ref={inputRef}
            id={id('custo')}
            className={inputClass}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={text}
            readOnly={submitting}
            aria-invalid={errorText ? true : undefined}
            aria-describedby={[errorText ? id('custo-erro') : null, id('custo-ajuda')]
              .filter(Boolean)
              .join(' ')}
            onChange={(event) => {
              setText(event.target.value)
              setFieldError(null)
            }}
          />
          {errorText && (
            <p id={id('custo-erro')} className={fieldErrorClass}>
              {errorText}
            </p>
          )}
          <p id={id('custo-ajuda')} className={fieldHintClass}>
            {UNIT_COST_HINT}
          </p>
        </div>
        <p className={fieldHintClass}>{UNIT_COST_REPLACED_HINT}</p>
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
            onClick={() => void requestClose()}
          >
            Cancelar
          </button>
          <button
            ref={submitRef}
            type="submit"
            className={buttonClass({ variant: 'primary' })}
            disabled={submitting || !canManage}
          >
            Salvar
          </button>
        </div>
      </form>
    </Dialog>
  )
}
