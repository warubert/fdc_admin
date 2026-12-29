import { useId, type ReactNode } from 'react'
import { fieldClass, fieldErrorClass, fieldHintClass, labelClass } from '../../shared/ui/styles'

export interface FieldControlProps {
  id: string
  'aria-invalid': true | undefined
  'aria-describedby': string | undefined
}

/** Campo com rótulo, dica e erro ligados ao controle. */
export function OrderField({
  label,
  error,
  hint,
  children,
}: {
  label: string
  error?: string | null
  hint?: ReactNode
  children: (control: FieldControlProps) => ReactNode
}) {
  const id = useId()
  const describedBy = [error ? `${id}-erro` : null, hint ? `${id}-dica` : null]
    .filter(Boolean)
    .join(' ')
  return (
    <div className={fieldClass}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy || undefined,
      })}
      {error && (
        <p id={`${id}-erro`} className={fieldErrorClass}>
          {error}
        </p>
      )}
      {hint && (
        <p id={`${id}-dica`} className={fieldHintClass}>
          {hint}
        </p>
      )}
    </div>
  )
}
