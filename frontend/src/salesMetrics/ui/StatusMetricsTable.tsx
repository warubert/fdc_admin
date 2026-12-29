import { ORDER_STATUS_LABELS } from '../../orders/domain/orderLabels'
import { formatMoney } from '../../shared/domain/decimalDisplay'
import type { StatusMetrics } from '../domain/salesMetrics'
import { MetricsSection } from './MetricsSection'
import {
  HEADER_CLASS,
  METRICS_TABLE_WRAPPER_CLASS,
  NUMBER_CELL_CLASS,
  NUMBER_HEADER_CLASS,
  TABLE_CLASS,
  TEXT_CELL_CLASS,
} from './metricsStyles'

const TITLE = 'Pedidos por estado'

/** Os estados como o servidor devolveu; o painel não reclassifica. */
export function StatusMetricsTable({ rows }: { rows: readonly StatusMetrics[] }) {
  return (
    <MetricsSection title={TITLE}>
      <div className={METRICS_TABLE_WRAPPER_CLASS}>
        <table className={TABLE_CLASS} aria-label={TITLE}>
          <thead>
            <tr>
              <th scope="col" className={HEADER_CLASS}>
                Estado
              </th>
              <th scope="col" className={NUMBER_HEADER_CLASS}>
                Pedidos
              </th>
              <th scope="col" className={NUMBER_HEADER_CLASS}>
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.status}>
                <td className={TEXT_CELL_CLASS}>{ORDER_STATUS_LABELS[row.status]}</td>
                <td className={NUMBER_CELL_CLASS}>{row.orders}</td>
                <td className={NUMBER_CELL_CLASS}>{formatMoney(row.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </MetricsSection>
  )
}
