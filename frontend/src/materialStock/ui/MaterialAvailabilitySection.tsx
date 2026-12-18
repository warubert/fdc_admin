import {
  CATALOG_MESSAGE_CLASS,
  SECTION_TITLE_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import {
  MATERIAL_DATA_LABEL_CLASS,
  MATERIAL_DATA_LIST_CLASS,
} from '../../materials/ui/materialsStyles'
import { STOCK_WARNING_CLASS, MOVEMENT_DELTA_CLASS } from '../../inventory/ui/stockStyles'
import { buttonClass } from '../../shared/ui/styles'
import { isNegativeDecimalText } from '../domain/decimalText'
import type { MaterialAvailability } from '../domain/materialStock'
import {
  formatMaterialQuantity,
  reservationOriginLabel,
  reservationRemaining,
} from '../domain/materialStockFormat'
import type { Loadable } from '../state/materialStockSlice'
import {
  AVAILABILITY_EXPLANATION,
  AVAILABILITY_FAILED,
  AVAILABILITY_LOADING,
  AVAILABILITY_TITLE,
  RESERVATIONS_EMPTY,
  RESERVATIONS_TRUNCATED,
  SHORTAGE_LABEL,
} from './materialStockMessages'

export interface MaterialAvailabilitySectionProps {
  availability: Loadable<MaterialAvailability>
  onRetry: () => void
}

/** Disponibilidade e reservas ativas (contracts/ui-material-stock.md, seção 3). */
export function MaterialAvailabilitySection({
  availability,
  onRetry,
}: MaterialAvailabilitySectionProps) {
  const { data } = availability
  let content
  if (data) {
    const unit = data.baseUnit
    const shortage = isNegativeDecimalText(data.available)
    content = (
      <>
        <dl className={MATERIAL_DATA_LIST_CLASS}>
          <dt className={MATERIAL_DATA_LABEL_CLASS}>Saldo físico</dt>
          <dd>{formatMaterialQuantity(data.onHand, unit)}</dd>
          <dt className={MATERIAL_DATA_LABEL_CLASS}>Reservado</dt>
          <dd>{formatMaterialQuantity(data.reserved, unit)}</dd>
          <dt className={MATERIAL_DATA_LABEL_CLASS}>Disponível</dt>
          <dd>
            {formatMaterialQuantity(data.available, unit)}
            {shortage && <span className={`${STOCK_WARNING_CLASS} ml-2`}>{SHORTAGE_LABEL}</span>}
          </dd>
        </dl>
        {data.reservations.length === 0 ? (
          <p className={CATALOG_MESSAGE_CLASS}>{RESERVATIONS_EMPTY}</p>
        ) : (
          <table className={`${TABLE_CLASS} mt-4`} aria-label="Reservas ativas">
            <thead className={TABLE_HEAD_CLASS}>
              <tr>
                {['Origem', 'Reservado', 'Consumido', 'Restante', 'Criada em'].map((label) => (
                  <th key={label} scope="col" className={TABLE_HEADER_CLASS}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.reservations.map((item) => (
                <tr key={item.id} className={TABLE_ROW_CLASS}>
                  <td data-label="Origem" className={TABLE_CELL_CLASS}>
                    {reservationOriginLabel(item.originKind)}
                  </td>
                  <td
                    data-label="Reservado"
                    className={`${TABLE_CELL_CLASS} ${MOVEMENT_DELTA_CLASS}`}
                  >
                    {formatMaterialQuantity(item.quantity, unit)}
                  </td>
                  <td
                    data-label="Consumido"
                    className={`${TABLE_CELL_CLASS} ${MOVEMENT_DELTA_CLASS}`}
                  >
                    {formatMaterialQuantity(item.consumedQuantity, unit)}
                  </td>
                  <td
                    data-label="Restante"
                    className={`${TABLE_CELL_CLASS} ${MOVEMENT_DELTA_CLASS}`}
                  >
                    {formatMaterialQuantity(reservationRemaining(item), unit)}
                  </td>
                  <td data-label="Criada em" className={TABLE_CELL_CLASS}>
                    {formatOccurredAt(item.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {data.truncated && <p className={CATALOG_MESSAGE_CLASS}>{RESERVATIONS_TRUNCATED}</p>}
      </>
    )
  } else if (availability.status === 'failed') {
    content = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p>{AVAILABILITY_FAILED}</p>
        <button type="button" className={buttonClass()} onClick={onRetry}>
          Tentar de novo
        </button>
      </div>
    )
  } else {
    content = (
      <p className={CATALOG_MESSAGE_CLASS} aria-busy="true">
        {AVAILABILITY_LOADING}
      </p>
    )
  }

  return (
    <section className="mt-8" aria-labelledby="material-disponibilidade-titulo">
      <h2 id="material-disponibilidade-titulo" className={SECTION_TITLE_CLASS}>
        {AVAILABILITY_TITLE}
      </h2>
      <p className="mt-1 text-sm text-ink-soft">{AVAILABILITY_EXPLANATION}</p>
      {content}
    </section>
  )
}
