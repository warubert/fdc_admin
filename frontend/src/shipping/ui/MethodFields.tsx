import { useId } from 'react'
import { buttonClass, fieldErrorClass } from '../../shared/ui/styles'
import { MAX_TRANSIT_DAYS, type MethodDraft, type MethodErrors } from '../domain/shippingSettings'
import { ShippingField } from './ShippingField'
import {
  dayErrorMessage,
  methodNameErrorMessage,
  moneyErrorMessage,
  TRANSIT_INVERTED,
} from './shippingMessages'
import { FIELD_GRID_CLASS, LEGEND_CLASS, METHOD_CLASS } from './shippingStyles'

export interface MethodFieldsProps {
  /** Posição na região, a partir de 1. */
  number: number
  method: MethodDraft
  errors: MethodErrors | undefined
  onChange: (method: MethodDraft) => void
  /** Ausente quando é a única: a região exige ao menos uma. */
  onRemove?: () => void
}

export function MethodFields({ number, method, errors, onChange, onRemove }: MethodFieldsProps) {
  const transitId = useId()
  const set = (field: Exclude<keyof MethodDraft, 'key'>) => (value: string) =>
    onChange({ ...method, [field]: value })
  const transitErrorId = errors?.transit ? transitId : undefined

  return (
    <fieldset className={METHOD_CLASS}>
      <legend className={LEGEND_CLASS}>Modalidade {number}</legend>
      <ShippingField
        label="Nome"
        value={method.name}
        onChange={set('name')}
        error={errors?.name && methodNameErrorMessage(errors.name)}
      />
      <div className={FIELD_GRID_CLASS}>
        <ShippingField
          label="Tarifa (R$)"
          inputMode="decimal"
          value={method.fee}
          onChange={set('fee')}
          error={errors?.fee && moneyErrorMessage(errors.fee, 'a tarifa')}
        />
        <ShippingField
          label="Frete grátis a partir de (R$)"
          hint="Em branco: sem frete grátis. Vale para subtotal maior ou igual ao valor; para “mais de R$ 400,00”, preencha 400,01 em cada modalidade de cada região."
          inputMode="decimal"
          value={method.freeShippingMinSubtotal}
          onChange={set('freeShippingMinSubtotal')}
          error={
            errors?.freeShippingMinSubtotal &&
            moneyErrorMessage(errors.freeShippingMinSubtotal, 'o subtotal')
          }
        />
        <ShippingField
          label="Prazo mínimo (dias)"
          inputMode="numeric"
          value={method.transitMinDays}
          onChange={set('transitMinDays')}
          errorId={transitErrorId}
          error={
            errors?.transitMinDays &&
            dayErrorMessage(errors.transitMinDays, 'o prazo mínimo', MAX_TRANSIT_DAYS)
          }
        />
        <ShippingField
          label="Prazo máximo (dias)"
          inputMode="numeric"
          value={method.transitMaxDays}
          onChange={set('transitMaxDays')}
          errorId={transitErrorId}
          error={
            errors?.transitMaxDays &&
            dayErrorMessage(errors.transitMaxDays, 'o prazo máximo', MAX_TRANSIT_DAYS)
          }
        />
      </div>
      {errors?.transit && (
        <p id={transitId} className={fieldErrorClass}>
          {TRANSIT_INVERTED}
        </p>
      )}
      {onRemove && (
        <button type="button" className={`${buttonClass()} self-start`} onClick={onRemove}>
          Remover modalidade
        </button>
      )}
    </fieldset>
  )
}
