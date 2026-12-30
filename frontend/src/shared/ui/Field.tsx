import { useId, type ReactNode } from 'react'
import { fieldClass, fieldErrorClass, fieldHintClass, inputClass, labelClass } from './styles'

export interface FieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  hint?: ReactNode
  /** Mostra o contador de caracteres; o valor não é cortado. */
  maxLength?: number
  multiline?: boolean
  readOnly?: boolean
  disabled?: boolean
  type?: 'text' | 'datetime-local'
  inputMode?: 'numeric' | 'decimal' | 'tel' | 'email' | 'url'
  /** Só a aparência: quem envia converte o valor. */
  uppercase?: boolean
}

/** Campo com rótulo, ajuda, contador e erro associados. */
export function Field({
  label,
  value,
  onChange,
  error,
  hint,
  maxLength,
  multiline,
  readOnly,
  disabled,
  type = 'text',
  inputMode,
  uppercase,
}: FieldProps) {
  const id = useId()
  const describedBy = [hint && `${id}-hint`, maxLength && `${id}-count`, error && `${id}-error`]
    .filter(Boolean)
    .join(' ')
  const common = {
    id,
    value,
    readOnly,
    disabled,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy || undefined,
  }

  return (
    <div className={fieldClass}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {multiline ? (
        <textarea
          {...common}
          rows={6}
          className={`${inputClass} py-2`}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input
          {...common}
          type={type}
          inputMode={inputMode}
          className={uppercase ? `${inputClass} uppercase` : inputClass}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {hint && (
        <p id={`${id}-hint`} className={fieldHintClass}>
          {hint}
        </p>
      )}
      {maxLength !== undefined && (
        <p id={`${id}-count`} className={fieldHintClass}>
          {value.length}/{maxLength}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className={fieldErrorClass}>
          {error}
        </p>
      )}
    </div>
  )
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  error,
  hint,
  disabled,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: readonly { value: string; label: string }[]
  error?: string
  hint?: string
  disabled?: boolean
}) {
  const id = useId()
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ')
  return (
    <div className={fieldClass}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <select
        id={id}
        className={inputClass}
        value={value}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && (
        <p id={`${id}-hint`} className={fieldHintClass}>
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className={fieldErrorClass}>
          {error}
        </p>
      )}
    </div>
  )
}
