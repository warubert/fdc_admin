'use client'

import { useId, useMemo, useState, type Ref } from 'react'
import {
  fieldClass,
  fieldErrorClass,
  fieldHintClass,
  inputClass,
  labelClass,
  linkButtonClass,
} from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadCategoryIndex } from '../application/categoryThunks'
import { filterParentOptions, parentOptions } from '../domain/categoryHierarchy'
import { selectCategoryIndex } from '../state/categorySelectors'

export const TRUNCATED_NOTICE =
  'A loja tem mais de 1.000 categorias; nem todas aparecem nesta lista.'
const INDEX_FAILED = 'Não foi possível carregar as categorias para escolher o pai.'
const UNKNOWN_PARENT = 'Categoria não identificada'

export interface ParentCategoryFieldProps {
  value: string | null
  onChange: (parentId: string | null) => void
  /** Em edição: a categoria e suas descendentes não aparecem como opção. */
  editingId?: string
  /** Pai atual, mantido como opção mesmo fora do índice. */
  currentParentId?: string | null
  /** Erro do campo vindo do servidor (ex.: pai não encontrado). */
  error?: string
  disabled?: boolean
  /** Para levar o foco à seleção quando o servidor recusar o pai. */
  selectRef?: Ref<HTMLSelectElement>
}

/** Filtro por texto e seleção do pai, a partir do índice de categorias da loja. */
export function ParentCategoryField({
  value,
  onChange,
  editingId,
  currentParentId,
  error,
  disabled,
  selectRef,
}: ParentCategoryFieldProps) {
  const dispatch = useAppDispatch()
  const index = useAppSelector(selectCategoryIndex)
  const [filter, setFilter] = useState('')
  const filterId = useId()
  const selectId = useId()
  const hintId = useId()
  const errorId = useId()

  const options = useMemo(
    () => parentOptions(index.items, { editingId, currentParentId }),
    [index.items, editingId, currentParentId],
  )
  const visible = filterParentOptions(options, filter, value)

  const hint =
    index.status === 'loading'
      ? 'Carregando categorias…'
      : index.status === 'failed'
        ? INDEX_FAILED
        : index.truncated
          ? TRUNCATED_NOTICE
          : null
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ')

  return (
    <div className={fieldClass}>
      <label htmlFor={filterId} className={labelClass}>
        Filtrar categorias
      </label>
      <input
        id={filterId}
        className={inputClass}
        type="text"
        autoComplete="off"
        value={filter}
        disabled={disabled}
        onChange={(event) => setFilter(event.target.value)}
      />
      <label htmlFor={selectId} className={labelClass}>
        Categoria pai
      </label>
      <select
        ref={selectRef}
        id={selectId}
        className={inputClass}
        value={value ?? ''}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        onChange={(event) => onChange(event.target.value === '' ? null : event.target.value)}
      >
        <option value="">Sem categoria pai</option>
        {visible.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name ?? UNKNOWN_PARENT}
          </option>
        ))}
      </select>
      {error && (
        <p id={errorId} className={fieldErrorClass}>
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className={fieldHintClass}>
          {hint}
          {index.status === 'failed' && (
            <>
              {' '}
              <button
                type="button"
                className={linkButtonClass}
                onClick={() => void dispatch(loadCategoryIndex())}
              >
                Tentar novamente
              </button>
            </>
          )}
        </p>
      )}
    </div>
  )
}
