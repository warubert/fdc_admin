'use client'

import { useEffect, useId } from 'react'
import {
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { buttonClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadAvailability } from '../application/orderThunks'
import { canQueryAvailability } from '../domain/orderActions'
import { availabilityText, quantityText } from '../domain/productionFormat'
import type { Order } from '../domain/productionOrder'
import { selectAvailabilityEntry } from '../state/productionSelectors'
import { unitSymbol } from './PlannedMaterialsTable'
import { productionMessage } from './productionMessages'
import {
  PRODUCTION_MESSAGE_CLASS,
  PRODUCTION_NUMBER_CLASS,
  PRODUCTION_SECTION_TITLE_CLASS,
  PRODUCTION_WARNING_CLASS,
} from './productionStyles'

export interface AvailabilitySectionProps {
  order: Order
  materialName: (id: string) => string
  left: boolean
}

/** Disponibilidade de materiais (planejada em diante, exceto cancelada). */
export function AvailabilitySection({ order, materialName, left }: AvailabilitySectionProps) {
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const entry = useAppSelector((state) => selectAvailabilityEntry(state, order.id))
  const titleId = useId()
  const applicable = canQueryAvailability(order.status)
  const blocked = !applicable || switching || left

  useEffect(() => {
    if (!blocked) void dispatch(loadAvailability({ id: order.id }))
  }, [blocked, dispatch, order.id])

  if (!applicable) return null
  const data = entry.value
  const units = new Map(order.materials.map((item) => [item.materialId, item.baseUnit]))

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <h2 id={titleId} className={PRODUCTION_SECTION_TITLE_CLASS}>
        Disponibilidade de materiais
      </h2>
      {entry.status === 'failed' && (
        <div className={PRODUCTION_MESSAGE_CLASS}>
          <p role="alert">
            {productionMessage(entry.error ?? { kind: 'unexpected' }, 'query').text}
          </p>
          <button
            type="button"
            className={buttonClass()}
            onClick={() => void dispatch(loadAvailability({ id: order.id }))}
          >
            Tentar de novo
          </button>
        </div>
      )}
      {!data && entry.status !== 'failed' && (
        <p className={PRODUCTION_MESSAGE_CLASS} role="status" aria-busy="true">
          Carregando disponibilidade…
        </p>
      )}
      {data && (
        <>
          {/* A frase só orienta a liberação: depois dela não se aplica (PB-002 da etapa 15). */}
          {order.status === 'planned' && (
            <p className={data.releasable ? PRODUCTION_MESSAGE_CLASS : PRODUCTION_WARNING_CLASS}>
              {data.releasable ? 'Pode ser liberada' : 'Falta material para liberar'}
            </p>
          )}
          <table className={TABLE_CLASS} aria-label="Disponibilidade">
            <thead className={TABLE_HEAD_CLASS}>
              <tr>
                {[
                  'Material',
                  'Necessário',
                  'Em estoque',
                  'Reservado por outras ordens',
                  'Reservado para esta ordem',
                  'Disponível',
                  'Falta',
                ].map((label) => (
                  <th key={label} scope="col" className={TABLE_HEADER_CLASS}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.materials.map((line) => {
                const unit = units.get(line.materialId)
                const withUnit = (text: string) => (
                  <>
                    {text}
                    {unit !== undefined && (
                      <>
                        {' '}
                        <span>{unitSymbol(unit)}</span>
                      </>
                    )}
                  </>
                )
                const short = line.shortage !== '0' && quantityText(line.shortage) !== '0'
                const numberCell = `${TABLE_CELL_CLASS} ${PRODUCTION_NUMBER_CLASS}`
                return (
                  <tr key={line.materialId} className={TABLE_ROW_CLASS}>
                    <td data-label="Material" className={TABLE_CELL_CLASS}>
                      {materialName(line.materialId)}
                    </td>
                    <td data-label="Necessário" className={numberCell}>
                      {withUnit(quantityText(line.requiredQuantity))}
                    </td>
                    <td data-label="Em estoque" className={numberCell}>
                      {withUnit(quantityText(line.onHand))}
                    </td>
                    <td data-label="Reservado por outras ordens" className={numberCell}>
                      {withUnit(quantityText(line.reservedByOthers))}
                    </td>
                    <td data-label="Reservado para esta ordem" className={numberCell}>
                      {withUnit(quantityText(line.reservedForOrder))}
                    </td>
                    <td data-label="Disponível" className={numberCell}>
                      {withUnit(availabilityText(line.availableForOrder))}
                    </td>
                    <td
                      data-label="Falta"
                      className={`${numberCell} ${short ? 'font-bold text-danger-ink' : ''}`}
                    >
                      {withUnit(quantityText(line.shortage))}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </>
      )}
    </section>
  )
}
