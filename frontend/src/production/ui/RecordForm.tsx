'use client'

import { useId, useRef, type FormEvent, type ReactNode, type RefObject } from 'react'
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
import type { ProductionMessage } from './productionMessages'

export interface RecordFormProps {
  title: string
  submitLabel?: string
  dirty: boolean
  submitting: boolean
  failure: ProductionMessage | null
  onSubmit: () => void
  onClose: () => void
  onReload: () => void
  initialFocusRef?: RefObject<HTMLElement | null>
  returnFocusFallback?: () => HTMLElement | null
  children: ReactNode
}

/** Moldura dos formulários de apontamento: diálogo, descarte, falha e envio. */
export function RecordForm({
  title,
  submitLabel = 'Registrar',
  dirty,
  submitting,
  failure,
  onSubmit,
  onClose,
  onReload,
  initialFocusRef,
  returnFocusFallback,
  children,
}: RecordFormProps) {
  const confirmDiscard = useConfirmDiscard()
  useUnsavedChanges(dirty)

  async function requestClose() {
    if (submitting) return
    if (!dirty || (await confirmDiscard())) onClose()
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!submitting) onSubmit()
  }

  return (
    <Dialog
      title={title}
      onRequestClose={() => void requestClose()}
      initialFocusRef={initialFocusRef}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        aria-label={title}
        className="flex flex-col gap-3.5"
        aria-busy={submitting}
        noValidate
        onSubmit={handleSubmit}
      >
        {children}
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
            type="button"
            className={buttonClass()}
            disabled={submitting}
            onClick={() => void requestClose()}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className={buttonClass({ variant: 'primary' })}
            disabled={submitting}
          >
            {failure?.retry ? 'Tentar de novo' : submitLabel}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

interface FieldShellProps {
  label: string
  error?: string | null
  hint?: string
  children: (props: {
    id: string
    'aria-invalid': true | undefined
    'aria-describedby': string | undefined
  }) => ReactNode
  /** Marca o campo como inválido mesmo sem mensagem própria (erro vindo da API). */
  invalid?: boolean
}

function FieldShell({ label, error, hint, children, invalid }: FieldShellProps) {
  const id = useId()
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ')
  return (
    <div className={fieldClass}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children({
        id,
        'aria-invalid': error || invalid ? true : undefined,
        'aria-describedby': describedBy === '' ? undefined : describedBy,
      })}
      {hint && (
        <p id={hintId} className={fieldHintClass}>
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className={fieldErrorClass}>
          {error}
        </p>
      )}
    </div>
  )
}

export interface TextFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string | null
  hint?: string
  disabled?: boolean
  inputMode?: 'decimal' | 'numeric' | 'text'
  type?: 'text' | 'date'
  max?: string
  inputRef?: RefObject<HTMLInputElement | null>
}

export function TextField({
  label,
  value,
  onChange,
  error,
  hint,
  disabled,
  inputMode = 'text',
  type = 'text',
  max,
  inputRef,
}: TextFieldProps) {
  return (
    <FieldShell label={label} error={error} hint={hint}>
      {(props) => (
        <input
          {...props}
          ref={inputRef}
          type={type}
          max={max}
          className={inputClass}
          inputMode={type === 'date' ? undefined : inputMode}
          autoComplete="off"
          value={value}
          readOnly={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </FieldShell>
  )
}

export function TextAreaField({
  label,
  value,
  onChange,
  error,
  hint,
  disabled,
  invalid,
}: Omit<TextFieldProps, 'inputMode' | 'type' | 'max' | 'inputRef'> & { invalid?: boolean }) {
  return (
    <FieldShell label={label} error={error} hint={hint} invalid={invalid}>
      {(props) => (
        <textarea
          {...props}
          className={inputClass}
          rows={3}
          value={value}
          readOnly={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </FieldShell>
  )
}

export interface SelectOption {
  value: string
  label: string
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  groups,
  placeholder,
  error,
  disabled,
  hint,
  selectRef,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options?: readonly SelectOption[]
  /** Grupos com título (ex.: materiais da ficha e demais). */
  groups?: readonly { label: string; options: readonly SelectOption[] }[]
  placeholder: string
  error?: string | null
  hint?: string
  disabled?: boolean
  selectRef?: RefObject<HTMLSelectElement | null>
}) {
  return (
    <FieldShell label={label} error={error} hint={hint}>
      {(props) => (
        <select
          {...props}
          ref={selectRef}
          className={inputClass}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">{placeholder}</option>
          {options?.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
          {groups?.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      )}
    </FieldShell>
  )
}

export function CheckboxField({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  )
}

export function useFirstFieldRef<T extends HTMLElement>() {
  return useRef<T>(null)
}
