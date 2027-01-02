import { formatDateText } from '../../shared/domain/dateText'
import { formatMoney } from '../../shared/domain/decimalDisplay'
import { dailyBarWidths } from '../domain/dailyBars'
import type { DailyMetrics } from '../domain/salesMetrics'
import { MetricsSection } from './MetricsSection'
import {
  BAR_CELL_CLASS,
  BAR_CLASS,
  BAR_TRACK_CLASS,
  DATE_CELL_CLASS,
  HEADER_CLASS,
  METRICS_TABLE_WRAPPER_CLASS,
  NUMBER_CELL_CLASS,
  NUMBER_HEADER_CLASS,
  TABLE_CLASS,
} from './metricsStyles'

const TITLE = 'Evolução diária'

/** A tabela é a informação; a barra é só desenho, escondida dos leitores de tela. */
export function DailyMetricsTable({ days }: { days: readonly Omit<DailyMetrics, 'costs'>[] }) {
  const widths = dailyBarWidths(days)
  return (
    <MetricsSection title={TITLE}>
      <div className={METRICS_TABLE_WRAPPER_CLASS}>
        <table className={TABLE_CLASS} aria-label={TITLE}>
          <thead>
            <tr>
              <th scope="col" className={HEADER_CLASS}>
                Data
              </th>
              <th scope="col" className={NUMBER_HEADER_CLASS}>
                Vendas
              </th>
              <th scope="col" className={NUMBER_HEADER_CLASS}>
                Total
              </th>
              <th scope="col" className={HEADER_CLASS}>
                <span className="sr-only">Proporção do total</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {days.map((day, index) => (
              <tr key={day.date}>
                <td className={DATE_CELL_CLASS}>{formatDateText(day.date)}</td>
                <td className={NUMBER_CELL_CLASS}>{day.orders}</td>
                <td className={NUMBER_CELL_CLASS}>{formatMoney(day.total)}</td>
                <td className={BAR_CELL_CLASS}>
                  <div className={BAR_TRACK_CLASS} aria-hidden="true">
                    {/* A largura é um dado, por isso vai em `style` (research R7). */}
                    <div className={BAR_CLASS} style={{ width: `${widths[index]}%` }} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </MetricsSection>
  )
}
