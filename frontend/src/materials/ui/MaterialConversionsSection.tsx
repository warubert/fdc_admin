'use client'

import { buttonClass } from '../../shared/ui/styles'
import { useAppSelector } from '../../store/hooks'
import {
  describeConversion,
  isRemovable,
  conversionRows,
  type Conversion,
} from '../domain/conversion'
import type { MaterialDetails } from '../domain/material'
import { UNIT_LABELS } from '../domain/unit'
import { selectCompatibleUnits, selectMaterialUnits } from '../state/materialSelectors'
import { materialErrorMessage, NO_COMPATIBLE_UNITS } from './materialMessages'
import {
  CONVERSION_ROW_CLASS,
  MATERIAL_BADGE_CLASS,
  MATERIAL_MESSAGE_CLASS,
  MATERIAL_SECTION_TITLE_CLASS,
} from './materialsStyles'

export interface MaterialConversionsSectionProps {
  details: MaterialDetails
  canManage: boolean
  onEnable: () => void
  onRemove: (conversion: Conversion) => void
  onRetryUnits: () => void
}

/** Seção "Unidades e conversões": fator exato do servidor, habilitação e remoção. */
export function MaterialConversionsSection({
  details,
  canManage,
  onEnable,
  onRemove,
  onRetryUnits,
}: MaterialConversionsSectionProps) {
  const units = useAppSelector(selectMaterialUnits)
  const compatible = useAppSelector(selectCompatibleUnits)
  const { material } = details
  const conversions = conversionRows(details.conversions, material.baseUnit)
  const unitsReady = units.status === 'ready'

  let action = null
  if (canManage) {
    if (units.status === 'failed' && units.error) {
      action = (
        <div className={MATERIAL_MESSAGE_CLASS}>
          <p role="alert">{materialErrorMessage('query', units.error).text}</p>
          <button type="button" className={buttonClass()} onClick={onRetryUnits}>
            Tentar novamente
          </button>
        </div>
      )
    } else if (unitsReady && compatible.length > 0) {
      action = (
        <button type="button" className={buttonClass()} onClick={onEnable}>
          Habilitar unidade
        </button>
      )
    } else if (unitsReady) {
      action = <p className="text-sm text-ink-soft">{NO_COMPATIBLE_UNITS}</p>
    }
  }

  return (
    <section className="mt-8" aria-labelledby="material-conversions-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="material-conversions-title" className={MATERIAL_SECTION_TITLE_CLASS}>
          Unidades e conversões
        </h2>
        {action && <div>{action}</div>}
      </div>
      <ul className="mt-3">
        {conversions.map((conversion) => (
          <li key={conversion.unitCode} className={CONVERSION_ROW_CLASS}>
            <span className="font-bold">{UNIT_LABELS[conversion.unitCode]}</span>
            <span>{describeConversion(conversion)}</span>
            {!isRemovable(conversion, material.baseUnit) && (
              <span className={MATERIAL_BADGE_CLASS}>Unidade-base</span>
            )}
            {canManage && isRemovable(conversion, material.baseUnit) && (
              <button
                type="button"
                className={buttonClass({ variant: 'ghost', size: 'sm' })}
                aria-label={`Remover ${UNIT_LABELS[conversion.unitCode]}`}
                onClick={() => onRemove(conversion)}
              >
                Remover
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
