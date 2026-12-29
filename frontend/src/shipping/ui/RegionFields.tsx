import { useId } from 'react'
import { buttonClass, fieldErrorClass } from '../../shared/ui/styles'
import {
  emptyMethodDraft,
  MAX_METHODS_PER_REGION,
  type MethodDraft,
  type NewKey,
  type RegionDraft,
  type ShippingDraftErrors,
} from '../domain/shippingSettings'
import { MethodFields } from './MethodFields'
import { ShippingField } from './ShippingField'
import {
  postalCodeErrorMessage,
  rangeErrorMessage,
  regionNameErrorMessage,
  TOO_MANY_METHODS,
} from './shippingMessages'
import { FIELD_GRID_CLASS, LEGEND_CLASS, REGION_CLASS, ROW_ACTIONS_CLASS } from './shippingStyles'

export interface RegionFieldsProps {
  /** Posição na lista, a partir de 1. */
  number: number
  region: RegionDraft
  errors: ShippingDraftErrors | null
  newKey: NewKey
  onChange: (region: RegionDraft) => void
  onRemove: () => void
}

export function RegionFields({
  number,
  region,
  errors,
  newKey,
  onChange,
  onRemove,
}: RegionFieldsProps) {
  const rangeId = useId()
  const own = errors?.byRegion[region.key]
  const rangeErrorId = own?.range ? rangeId : undefined
  const set = (field: 'name' | 'postalCodeStart' | 'postalCodeEnd') => (value: string) =>
    onChange({ ...region, [field]: value })
  const setMethods = (methods: MethodDraft[]) => onChange({ ...region, methods })

  return (
    <fieldset className={REGION_CLASS}>
      <legend className={LEGEND_CLASS}>Região {number}</legend>
      <ShippingField
        label="Nome"
        value={region.name}
        onChange={set('name')}
        error={own?.name && regionNameErrorMessage(own.name)}
      />
      <div className={FIELD_GRID_CLASS}>
        <ShippingField
          label="CEP inicial"
          inputMode="numeric"
          value={region.postalCodeStart}
          onChange={set('postalCodeStart')}
          errorId={rangeErrorId}
          error={
            own?.postalCodeStart && postalCodeErrorMessage(own.postalCodeStart, 'o CEP inicial')
          }
        />
        <ShippingField
          label="CEP final"
          inputMode="numeric"
          value={region.postalCodeEnd}
          onChange={set('postalCodeEnd')}
          errorId={rangeErrorId}
          error={own?.postalCodeEnd && postalCodeErrorMessage(own.postalCodeEnd, 'o CEP final')}
        />
      </div>
      {own?.range && (
        <p id={rangeId} className={fieldErrorClass}>
          {rangeErrorMessage(own.range, own.withRegions)}
        </p>
      )}
      {region.methods.map((method, index) => (
        <MethodFields
          key={method.key}
          number={index + 1}
          method={method}
          errors={errors?.byMethod[method.key]}
          onChange={(next) =>
            setMethods(region.methods.map((item) => (item.key === next.key ? next : item)))
          }
          onRemove={
            region.methods.length > 1
              ? () => setMethods(region.methods.filter((item) => item.key !== method.key))
              : undefined
          }
        />
      ))}
      {own?.methods && <p className={fieldErrorClass}>{TOO_MANY_METHODS}</p>}
      <div className={ROW_ACTIONS_CLASS}>
        <button
          type="button"
          className={buttonClass()}
          disabled={region.methods.length >= MAX_METHODS_PER_REGION}
          onClick={() => setMethods([...region.methods, emptyMethodDraft(newKey)])}
        >
          Adicionar modalidade
        </button>
        <button type="button" className={buttonClass()} onClick={onRemove}>
          Remover região
        </button>
      </div>
    </fieldset>
  )
}
