'use client'

import { useEffect } from 'react'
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
import { loadMaterialUsage } from '../application/orderThunks'
import { quantityText } from '../domain/productionFormat'
import type { MaterialUsageLine } from '../domain/productionRecord'
import { selectUsageEntry } from '../state/productionSelectors'
import { OrderFrame, type OrderViewContext } from './OrderFrame'
import { unitSymbol } from './PlannedMaterialsTable'
import { productionMessage } from './productionMessages'
import { PRODUCTION_MESSAGE_CLASS, PRODUCTION_NUMBER_CLASS } from './productionStyles'

/** Uso de materiais da ordem (`/producao/{id}/materiais`). */
export function MaterialUsageScreen() {
  return <OrderFrame section="materiais">{(context) => <UsageView {...context} />}</OrderFrame>
}

const COLUMNS = [
  'Material',
  'Na ficha',
  'Necessidade',
  'Reservado',
  'Consumido da reserva',
  'Reserva restante',
  'Acima do planejado',
  'Perda',
] as const

function UsageView({ order, names, left }: OrderViewContext) {
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const entry = useAppSelector((state) => selectUsageEntry(state, order.id))
  const blocked = switching || left

  useEffect(() => {
    if (!blocked) void dispatch(loadMaterialUsage({ id: order.id }))
  }, [blocked, dispatch, order.id])

  const lines = entry.value
  if (entry.status === 'failed') {
    return (
      <div className={PRODUCTION_MESSAGE_CLASS}>
        <p role="alert">{productionMessage(entry.error ?? { kind: 'unexpected' }, 'query').text}</p>
        <button
          type="button"
          className={buttonClass()}
          onClick={() => void dispatch(loadMaterialUsage({ id: order.id }))}
        >
          Tentar de novo
        </button>
      </div>
    )
  }
  if (!lines) {
    return (
      <p className={PRODUCTION_MESSAGE_CLASS} role="status" aria-busy="true">
        Carregando uso de materiais…
      </p>
    )
  }
  if (lines.length === 0) {
    return <p className={PRODUCTION_MESSAGE_CLASS}>Nenhum material planejado ou apontado.</p>
  }
  const amount = (line: MaterialUsageLine, text: string) => (
    <>
      {quantityText(text)} <span>{unitSymbol(line.baseUnitCode)}</span>
    </>
  )
  return (
    <table className={TABLE_CLASS} aria-label="Uso de materiais">
      <thead className={TABLE_HEAD_CLASS}>
        <tr>
          {COLUMNS.map((label) => (
            <th key={label} scope="col" className={TABLE_HEADER_CLASS}>
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {lines.map((line) => {
          const number = `${TABLE_CELL_CLASS} ${PRODUCTION_NUMBER_CLASS}`
          return (
            <tr key={line.materialId} className={TABLE_ROW_CLASS}>
              <td data-label="Material" className={TABLE_CELL_CLASS}>
                {names.materialName(line.materialId)}
              </td>
              <td data-label="Na ficha" className={TABLE_CELL_CLASS}>
                {line.inSnapshot ? 'Sim' : 'Não'}
              </td>
              <td data-label="Necessidade" className={number}>
                {amount(line, line.requiredQuantity)}
              </td>
              <td data-label="Reservado" className={number}>
                {amount(line, line.reservedQuantity)}
              </td>
              <td data-label="Consumido da reserva" className={number}>
                {amount(line, line.consumedFromReservation)}
              </td>
              <td data-label="Reserva restante" className={number}>
                {amount(line, line.remainingReserved)}
              </td>
              <td data-label="Acima do planejado" className={number}>
                {amount(line, line.overPlannedConsumed)}
              </td>
              <td data-label="Perda" className={number}>
                {amount(line, line.lostQuantity)}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
