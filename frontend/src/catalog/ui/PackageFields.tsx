import { useId } from 'react'
import { Field } from '../../shared/ui/Field'
import { fieldHintClass, labelClass } from '../../shared/ui/styles'
import {
  PACKAGE_FIELDS,
  packageFieldMax,
  type PackageDraft,
  type PackageErrors,
  type PackageField,
  type PackageFieldError,
} from '../domain/product'

const LABELS: Record<PackageField, string> = {
  weightGrams: 'Peso (g)',
  heightCm: 'Altura (cm)',
  widthCm: 'Largura (cm)',
  lengthCm: 'Comprimento (cm)',
}

function errorMessage(field: PackageField, error: PackageFieldError): string {
  if (error === 'required') return 'Preencha os quatro campos ou nenhum.'
  if (error === 'not_integer') return 'Use um número inteiro.'
  return `Use um valor de 1 a ${packageFieldMax(field)}.`
}

/** Peso e medidas do produto embalado, usados na cotação pelo SuperFrete. */
export function PackageFields({
  value,
  errors = {},
  onChange,
}: {
  value: PackageDraft
  errors?: PackageErrors
  onChange: (value: PackageDraft) => void
}) {
  const hintId = useId()
  return (
    <fieldset className="flex min-w-0 flex-col gap-2" aria-describedby={hintId}>
      <legend className={`${labelClass} mb-1.5`}>Peso e medidas do produto embalado</legend>
      <p id={hintId} className={fieldHintClass}>
        Opcional. Valem para todas as variantes e servem para cotar pelo SuperFrete. Se um item do
        carrinho não tiver medidas, o frete do carrinho inteiro usa a tabela por região.
      </p>
      <div className="grid grid-cols-2 items-start gap-3">
        {PACKAGE_FIELDS.map((field) => {
          const error = errors[field]
          return (
            <Field
              key={field}
              label={LABELS[field]}
              inputMode="numeric"
              value={value[field]}
              error={error && errorMessage(field, error)}
              onChange={(text) => onChange({ ...value, [field]: text })}
            />
          )
        })}
      </div>
    </fieldset>
  )
}
