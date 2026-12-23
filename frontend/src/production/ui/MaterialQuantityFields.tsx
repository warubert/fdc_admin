'use client'

import type { RefObject } from 'react'
import { selectMaterialOptions } from '../../engineering/state/specificationSelectors'
import { UNIT_LABELS, isUnitCode } from '../../materials/domain/unit'
import { buttonClass, fieldErrorClass } from '../../shared/ui/styles'
import { useAppSelector } from '../../store/hooks'
import type { Order } from '../domain/productionOrder'
import type { QuantityError } from '../domain/recordDrafts'
import { SelectField, TextField } from './RecordForm'
import { quantityMessage } from './recordMessages'
import type { useMaterialUnits } from './useMaterialUnits'
import type { useProductionReferences } from './useProductionReferences'

export interface MaterialQuantityValue {
  materialId: string
  quantity: string
  unitCode: string
}

export interface MaterialQuantityFieldsProps {
  order: Order
  names: ReturnType<typeof useProductionReferences>
  value: MaterialQuantityValue
  onChange: (patch: Partial<MaterialQuantityValue>) => void
  units: ReturnType<typeof useMaterialUnits>
  errors: {
    materialId?: 'required'
    quantity?: QuantityError
    unitCode?: 'required' | 'not_allowed'
  }
  disabled: boolean
  materialRef: RefObject<HTMLSelectElement | null>
}

const unitLabel = (code: string) => (isUnitCode(code) ? UNIT_LABELS[code] : code)

/** Material (da ficha primeiro), quantidade e unidade (base e conversões do material). */
export function MaterialQuantityFields({
  order,
  names,
  value,
  onChange,
  units,
  errors,
  disabled,
  materialRef,
}: MaterialQuantityFieldsProps) {
  const active = useAppSelector((state) => selectMaterialOptions(state, null))
  const snapshotIds = new Set(order.materials.map((item) => item.materialId))
  const snapshot = [...snapshotIds].map((id) => ({ value: id, label: names.materialName(id) }))
  const others = active
    .filter((option) => !snapshotIds.has(option.id))
    .map((option) => ({ value: option.id, label: option.item.name }))
  const groups = [
    { label: 'Materiais da ficha', options: snapshot },
    ...(others.length > 0 ? [{ label: 'Outros materiais', options: others }] : []),
  ]
  const allowed = units.allowed ?? (value.unitCode ? [value.unitCode] : [])

  return (
    <>
      <SelectField
        label="Material"
        placeholder="Escolha o material"
        value={value.materialId}
        groups={groups}
        selectRef={materialRef}
        disabled={disabled}
        error={errors.materialId ? 'Escolha o material.' : null}
        onChange={(materialId) => onChange({ materialId, unitCode: '' })}
      />
      <TextField
        label="Quantidade"
        inputMode="decimal"
        value={value.quantity}
        disabled={disabled}
        error={errors.quantity ? quantityMessage(errors.quantity) : null}
        onChange={(quantity) => onChange({ quantity })}
      />
      <SelectField
        label="Unidade"
        placeholder="Escolha a unidade"
        value={value.unitCode}
        options={allowed.map((code) => ({ value: code, label: unitLabel(code) }))}
        disabled={disabled || value.materialId === '' || units.loading}
        hint={units.loading ? 'Carregando unidades…' : undefined}
        error={
          errors.unitCode === 'required'
            ? 'Escolha a unidade.'
            : errors.unitCode === 'not_allowed'
              ? 'Unidade não permitida para este material.'
              : null
        }
        onChange={(unitCode) => onChange({ unitCode })}
      />
      {units.failed && (
        <div className="flex flex-wrap items-center gap-3">
          <p className={fieldErrorClass} role="alert">
            Não foi possível carregar as unidades.
          </p>
          <button
            type="button"
            className={buttonClass({ size: 'sm' })}
            aria-label="Tentar de novo: unidades"
            onClick={units.retry}
          >
            Tentar de novo
          </button>
        </div>
      )}
    </>
  )
}
