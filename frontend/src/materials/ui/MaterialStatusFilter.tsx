import { useId } from 'react'
import { inputClass, labelClass } from '../../shared/ui/styles'
import type { MaterialStatus } from '../domain/material'

export interface MaterialStatusFilterProps {
  value: MaterialStatus | null
  onChange: (status: MaterialStatus | null) => void
  disabled?: boolean
}

const OPTIONS: { value: MaterialStatus | ''; label: string }[] = [
  { value: '', label: 'Todos' },
  { value: 'active', label: 'Ativos' },
  { value: 'inactive', label: 'Inativos' },
]

/** Filtro da lista por estado; o endereço guarda a escolha. */
export function MaterialStatusFilter({ value, onChange, disabled }: MaterialStatusFilterProps) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={labelClass}>
        Estado
      </label>
      <select
        id={id}
        className={inputClass}
        value={value ?? ''}
        disabled={disabled}
        onChange={(event) => onChange((event.target.value || null) as MaterialStatus | null)}
      >
        {OPTIONS.map((option) => (
          <option key={option.label} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}
