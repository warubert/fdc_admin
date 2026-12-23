import {
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import { quantityText, reservationStatusLabel } from '../domain/productionFormat'
import type { PlannedMaterial, Reservation } from '../domain/productionOrder'
import { unitSymbol } from './PlannedMaterialsTable'
import { PRODUCTION_NUMBER_CLASS } from './productionStyles'

export interface ReservationsTableProps {
  reservations: readonly Reservation[]
  materials: readonly PlannedMaterial[]
  materialName: (id: string) => string
}

/** Reservas de material da ordem (ativas e liberadas). */
export function ReservationsTable({
  reservations,
  materials,
  materialName,
}: ReservationsTableProps) {
  const units = new Map(materials.map((item) => [item.materialId, item.baseUnit]))
  return (
    <table className={TABLE_CLASS} aria-label="Reservas">
      <thead className={TABLE_HEAD_CLASS}>
        <tr>
          {['Material', 'Reservado', 'Consumido', 'Situação', 'Liberada em'].map((label) => (
            <th key={label} scope="col" className={TABLE_HEADER_CLASS}>
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {reservations.map((item) => {
          const unit = units.get(item.materialId)
          const suffix =
            unit === undefined ? null : (
              <>
                {' '}
                <span>{unitSymbol(unit)}</span>
              </>
            )
          const numberCell = `${TABLE_CELL_CLASS} ${PRODUCTION_NUMBER_CLASS}`
          return (
            <tr key={item.id} className={TABLE_ROW_CLASS}>
              <td data-label="Material" className={TABLE_CELL_CLASS}>
                {materialName(item.materialId)}
              </td>
              <td data-label="Reservado" className={numberCell}>
                {quantityText(item.quantity)}
                {suffix}
              </td>
              <td data-label="Consumido" className={numberCell}>
                {quantityText(item.consumedQuantity)}
                {suffix}
              </td>
              <td data-label="Situação" className={TABLE_CELL_CLASS}>
                {reservationStatusLabel(item.status)}
              </td>
              <td data-label="Liberada em" className={TABLE_CELL_CLASS}>
                {item.releasedAt ? formatOccurredAt(item.releasedAt) : '—'}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
