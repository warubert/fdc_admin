import { useId } from 'react'
import { inputClass, labelClass } from '../../shared/ui/styles'
import type { WorkCenter } from '../domain/resource'
import { statusLabel } from '../domain/resourceFormat'

export interface WorkCenterFilterProps {
  value: string | null
  /** Todos os centros (qualquer estado), do índice. */
  centers: readonly WorkCenter[]
  onChange: (workCenterId: string | null) => void
  disabled?: boolean
}

/** Filtro da lista de máquinas por centro; o endereço guarda a escolha. */
export function WorkCenterFilter({ value, centers, onChange, disabled }: WorkCenterFilterProps) {
  const id = useId()
  const sorted = [...centers].sort((a, b) => a.code.localeCompare(b.code, 'pt-BR'))
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={labelClass}>
        Centro de trabalho
      </label>
      <select
        id={id}
        className={inputClass}
        value={value ?? ''}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value || null)}
      >
        <option value="">Todos</option>
        {sorted.map((center) => (
          <option key={center.id} value={center.id}>
            {center.code} · {center.name}
            {center.status === 'inactive' ? ` (${statusLabel('inactive').toLowerCase()})` : ''}
          </option>
        ))}
      </select>
    </div>
  )
}
