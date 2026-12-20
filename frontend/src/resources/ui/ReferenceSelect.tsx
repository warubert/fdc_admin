import type { Ref } from 'react'
import { fieldClass, fieldErrorClass, inputClass, labelClass } from '../../shared/ui/styles'
import type { ReferenceOption } from '../domain/resourceDraft'

export interface ReferenceSelectProps<T> {
  id: string
  errorId: string
  label: string
  placeholder: string
  value: string
  options: readonly ReferenceOption<T>[]
  optionLabel: (item: T) => string
  error: string | null
  disabled?: boolean
  selectRef?: Ref<HTMLSelectElement>
  onChange: (id: string) => void
}

/** Seleção de uma referência (centro, função): ativos e a atual inativa marcada "(inativo)". */
export function ReferenceSelect<T>({
  id,
  errorId,
  label,
  placeholder,
  value,
  options,
  optionLabel,
  error,
  disabled,
  selectRef,
  onChange,
}: ReferenceSelectProps<T>) {
  return (
    <div className={fieldClass}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <select
        ref={selectRef}
        id={id}
        className={inputClass}
        value={value}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {optionLabel(option.item)}
            {option.inactive ? ' (inativo)' : ''}
          </option>
        ))}
      </select>
      {error && (
        <p id={errorId} className={fieldErrorClass}>
          {error}
        </p>
      )}
    </div>
  )
}
