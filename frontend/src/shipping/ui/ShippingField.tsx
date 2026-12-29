import { useId } from 'react'
import {
  fieldClass,
  fieldErrorClass,
  fieldHintClass,
  inputClass,
  labelClass,
} from '../../shared/ui/styles'

export interface ShippingFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  /** Mensagem própria deste campo. */
  error?: string
  /** Mensagem exibida fora do campo (faixa, prazo) que também o invalida. */
  errorId?: string
  hint?: string
  inputMode?: 'numeric' | 'decimal'
}

/** Campo de texto do formulário de frete com dica e erro associados. */
export function ShippingField({
  label,
  value,
  onChange,
  error,
  errorId,
  hint,
  inputMode,
}: ShippingFieldProps) {
  const id = useId()
  const ownErrorId = `${id}-erro`
  const hintId = `${id}-dica`
  const describedBy = [hint && hintId, error && ownErrorId, errorId].filter(Boolean).join(' ')

  return (
    <div className={fieldClass}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        className={inputClass}
        value={value}
        inputMode={inputMode}
        autoComplete="off"
        aria-invalid={Boolean(error || errorId) || undefined}
        aria-describedby={describedBy || undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && (
        <p id={hintId} className={fieldHintClass}>
          {hint}
        </p>
      )}
      {error && (
        <p id={ownErrorId} className={fieldErrorClass}>
          {error}
        </p>
      )}
    </div>
  )
}
