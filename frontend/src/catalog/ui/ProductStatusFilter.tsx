import { useId } from 'react'
import { inputClass, labelClass } from '../../shared/ui/styles'
import type { ProductStatus } from '../domain/product'

export interface ProductStatusFilterProps {
  value: ProductStatus | null
  onChange: (status: ProductStatus | null) => void
  disabled?: boolean
}

const OPTIONS: { value: ProductStatus | ''; label: string }[] = [
  { value: '', label: 'Todos' },
  { value: 'draft', label: 'Rascunho' },
  { value: 'active', label: 'Ativo' },
  { value: 'archived', label: 'Arquivado' },
]

/** Filtro da lista por estado (FR-003); o endereço guarda a escolha. */
export function ProductStatusFilter({ value, onChange, disabled }: ProductStatusFilterProps) {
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
        onChange={(event) => onChange((event.target.value || null) as ProductStatus | null)}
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
