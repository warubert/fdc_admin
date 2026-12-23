'use client'

import { useId, useRef, useState, type FormEvent } from 'react'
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
import { REASON_MAX, type ReasonError, type ReasonResult } from '../domain/reasonDraft'
import type { Outcome } from './outcome'
import type { useProductionWrite } from './useProductionWrite'

export interface ReasonField {
  label: string
  /** Texto de apoio abaixo do campo. */
  hint?: string
  /** Valida o texto digitado e devolve o valor a enviar. */
  validate: (text: string) => ReasonResult<string | null>
  /** Mensagens por erro de validação. */
  errors: Partial<Record<ReasonError, string>>
}

export interface ActionDialogProps {
  title: string
  description?: string
  confirmLabel: string
  danger?: boolean
  field?: ReasonField
  write: ReturnType<typeof useProductionWrite>
  /** Envia a escrita com o valor validado (nulo quando o campo é opcional e vazio). */
  submit: (value: string | null) => Promise<Outcome<unknown> | null>
  onClose: () => void
  onDone: () => void
  onReload: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/**
 * Confirmação de uma ação da ordem, com motivo (ou nota) opcional ou obrigatório. A escrita nunca
 * é repetida sozinha; a falha fica no diálogo com "Recarregar ordem" e o texto digitado.
 */
export function ActionDialog({
  title,
  description,
  confirmLabel,
  danger = false,
  field,
  write,
  submit,
  onClose,
  onDone,
  onReload,
  returnFocusFallback,
}: ActionDialogProps) {
  const confirmDiscard = useConfirmDiscard()
  const [text, setText] = useState('')
  const [error, setError] = useState<ReasonError | null>(null)
  const fieldRef = useRef<HTMLTextAreaElement>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const fieldId = useId()
  const hintId = useId()
  const dirty = text !== ''
  useUnsavedChanges(dirty)

  async function requestClose() {
    if (write.submitting) return
    if (!dirty || (await confirmDiscard())) onClose()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (write.submitting) return
    let value: string | null = null
    if (field) {
      const result = field.validate(text)
      if (!result.ok) {
        setError(result.error)
        return
      }
      value = result.value
    }
    setError(null)
    const outcome = await submit(value)
    if (outcome?.kind === 'done') onDone()
  }

  const failure = write.failure
  return (
    <Dialog
      title={title}
      description={description}
      onRequestClose={() => void requestClose()}
      initialFocusRef={field ? fieldRef : backRef}
      returnFocusFallback={returnFocusFallback}
    >
      <form
        aria-label={title}
        className="flex flex-col gap-3.5"
        aria-busy={write.submitting}
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
      >
        {field && (
          <div className={fieldClass}>
            <label htmlFor={fieldId} className={labelClass}>
              {field.label}
            </label>
            <textarea
              ref={fieldRef}
              id={fieldId}
              className={inputClass}
              rows={3}
              value={text}
              readOnly={write.submitting}
              aria-invalid={error ? true : undefined}
              aria-describedby={hintId}
              onChange={(event) => {
                setText(event.target.value)
                write.clearFailure()
              }}
            />
            <p id={hintId} className={fieldHintClass}>
              {field.hint ?? `Até ${REASON_MAX} caracteres.`}
            </p>
            {error && <p className={fieldErrorClass}>{field.errors[error]}</p>}
          </div>
        )}
        {failure && (
          <div className="flex flex-col items-start gap-2">
            <p className={formErrorClass} role="alert">
              {failure.text}
            </p>
            {failure.reload && (
              <button type="button" className={buttonClass()} onClick={onReload}>
                Recarregar ordem
              </button>
            )}
          </div>
        )}
        <div className={dialogActionsClass}>
          <button
            ref={backRef}
            type="button"
            className={buttonClass()}
            disabled={write.submitting}
            onClick={() => void requestClose()}
          >
            Voltar
          </button>
          <button
            type="submit"
            className={buttonClass({ variant: danger ? 'danger' : 'primary' })}
            disabled={write.submitting}
          >
            {failure?.retry ? 'Tentar de novo' : confirmLabel}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
