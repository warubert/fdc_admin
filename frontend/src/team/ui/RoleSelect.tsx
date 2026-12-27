'use client'

import { useId, type Ref } from 'react'
import { roleLabel } from '../../identity/domain/identity'
import { fieldClass, fieldErrorClass, inputClass, labelClass } from '../../shared/ui/styles'
import { ASSIGNABLE_ROLES, type AssignableRole } from '../domain/team'

export interface RoleSelectProps {
  value: AssignableRole | ''
  onChange: (role: AssignableRole | '') => void
  /** Texto da opção vazia; sem ele, não há opção vazia. */
  placeholder?: string
  error?: string
  selectRef?: Ref<HTMLSelectElement>
}

/** Campo "Papel" com os papéis atribuíveis; "Proprietário" nunca é oferecido. */
export function RoleSelect({ value, onChange, placeholder, error, selectRef }: RoleSelectProps) {
  const id = useId()
  const errorId = useId()

  return (
    <div className={fieldClass}>
      <label htmlFor={id} className={labelClass}>
        Papel
      </label>
      <select
        ref={selectRef}
        id={id}
        className={inputClass}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => onChange(event.target.value as AssignableRole | '')}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {ASSIGNABLE_ROLES.map((role) => (
          <option key={role} value={role}>
            {roleLabel(role)}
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
