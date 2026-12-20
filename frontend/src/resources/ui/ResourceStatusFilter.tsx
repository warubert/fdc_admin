import { useId } from 'react'
import { inputClass, labelClass } from '../../shared/ui/styles'
import type { ResourceStatusFilter as Filter } from '../domain/resource'

export interface ResourceStatusFilterProps {
  value: Filter
  onChange: (status: Filter) => void
  disabled?: boolean
}

const OPTIONS: { value: Exclude<Filter, null> | ''; label: string }[] = [
  { value: '', label: 'Todos' },
  { value: 'active', label: 'Ativos' },
  { value: 'inactive', label: 'Inativos' },
]

/** Filtro da lista por estado; o endereço guarda a escolha. */
export function ResourceStatusFilter({ value, onChange, disabled }: ResourceStatusFilterProps) {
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
        onChange={(event) => onChange((event.target.value || null) as Filter)}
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
