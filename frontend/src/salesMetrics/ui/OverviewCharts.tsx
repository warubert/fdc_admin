import { formatMoney } from '../../shared/domain/decimalDisplay'
import { chartScale } from '../domain/chartScale'
import { toCents } from '../domain/moneyCents'
import type { SalesMetrics } from '../domain/salesMetrics'
import {
  groupSales,
  isMonthly,
  salesByWeekday,
  type PointCosts,
  type SalesPoint,
} from '../domain/salesSeries'
import { ColumnChart, type ChartPoint } from './ColumnChart'
import {
  DATE_CELL_CLASS,
  HEADER_CLASS,
  METRICS_TABLE_WRAPPER_CLASS,
  NUMBER_CELL_CLASS,
  NUMBER_HEADER_CLASS,
  TABLE_CLASS,
} from './metricsStyles'
import { CHARTS_CLASS } from './overviewStyles'

const count = new Intl.NumberFormat('pt-BR')
const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 2 })

const moneyTick = (cents: number) => `R$ ${compact.format(cents / 100)}`

const ordersPoint = ({ key, label, title, orders }: SalesPoint): ChartPoint => ({
  key,
  label,
  title,
  value: orders,
  text: `${count.format(orders)} ${orders === 1 ? 'venda' : 'vendas'}`,
})

const moneyPoint = ({ key, label, title }: SalesPoint, money: string): ChartPoint => ({
  key,
  label,
  title,
  value: Number(toCents(money)),
  text: formatMoney(money),
})

const UNKNOWN = 'Sem custo cadastrado'

/** Venda sem custo conhecido não é custo nem lucro zero; dia sem venda é. */
function costPoint(point: SalesPoint, costs: PointCosts, money: string | null): ChartPoint {
  const { unitsWithCost, unitsWithoutCost } = costs
  if (unitsWithCost === 0 && unitsWithoutCost > 0)
    return { ...moneyPoint(point, '0.00'), value: null, text: UNKNOWN }
  const drawn = moneyPoint(point, money ?? '0.00')
  return unitsWithoutCost === 0
    ? drawn
    : { ...drawn, title: `${point.title} · ${unitsWithoutCost} sem custo` }
}

const costText = (costs: PointCosts | null, money: string | null) =>
  !costs || costs.unitsWithCost === 0 ? '—' : formatMoney(money ?? '0.00')

/** Gráficos do período e a tabela com os mesmos números. */
export function OverviewCharts({ metrics }: { metrics: SalesMetrics }) {
  const points = groupSales(metrics.daily)
  const unit = isMonthly(metrics.daily) ? 'mês' : 'dia'
  const revenue = points.map((point) => moneyPoint(point, point.total))
  const withCosts = points.flatMap((point) => (point.costs ? { point, costs: point.costs } : []))
  const costs = withCosts.map(({ point, costs }) => costPoint(point, costs, costs.cost))
  const profits = withCosts.map(({ point, costs }) => costPoint(point, costs, costs.profit))
  // Só há o que desenhar com alguma peça com custo (ou sem nenhuma venda).
  const drawCosts =
    metrics.costs !== null && (metrics.costs.unitsWithCost > 0 || metrics.units === 0)
  // Uma escala só para os três gráficos de dinheiro: as alturas se comparam.
  const moneyScale = chartScale(
    (drawCosts ? [...revenue, ...costs, ...profits] : revenue).map(({ value }) => value ?? 0),
  )
  return (
    <>
      <div className={CHARTS_CLASS}>
        <ColumnChart
          title={`Vendas por ${unit}`}
          points={points.map(ordersPoint)}
          formatTick={count.format}
        />
        <ColumnChart
          title={`Faturamento por ${unit}`}
          points={revenue}
          formatTick={moneyTick}
          scale={moneyScale}
        />
        {drawCosts && (
          <>
            <ColumnChart
              title={`Custos por ${unit}`}
              points={costs}
              formatTick={moneyTick}
              scale={moneyScale}
            />
            <ColumnChart
              title={`Lucro estimado por ${unit}`}
              points={profits}
              formatTick={moneyTick}
              scale={moneyScale}
            />
          </>
        )}
      </div>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-bold text-brand-ink">
          Ver os números em tabela
        </summary>
        <div className={`mt-3 ${METRICS_TABLE_WRAPPER_CLASS}`}>
          <table className={TABLE_CLASS} aria-label={`Números por ${unit}`}>
            <thead>
              <tr>
                <th scope="col" className={HEADER_CLASS}>
                  {unit === 'mês' ? 'Mês' : 'Dia'}
                </th>
                <th scope="col" className={NUMBER_HEADER_CLASS}>
                  Vendas
                </th>
                <th scope="col" className={NUMBER_HEADER_CLASS}>
                  Faturamento
                </th>
                {metrics.costs && (
                  <>
                    <th scope="col" className={NUMBER_HEADER_CLASS}>
                      Custos
                    </th>
                    <th scope="col" className={NUMBER_HEADER_CLASS}>
                      Lucro
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.key}>
                  <td className={DATE_CELL_CLASS}>{point.title}</td>
                  <td className={NUMBER_CELL_CLASS}>{count.format(point.orders)}</td>
                  <td className={NUMBER_CELL_CLASS}>{formatMoney(point.total)}</td>
                  {metrics.costs && (
                    <>
                      <td className={NUMBER_CELL_CLASS}>
                        {costText(point.costs, point.costs?.cost ?? null)}
                      </td>
                      <td className={NUMBER_CELL_CLASS}>
                        {costText(point.costs, point.costs?.profit ?? null)}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  )
}

export function WeekdayChart({ metrics }: { metrics: SalesMetrics }) {
  return (
    <ColumnChart
      title="Vendas por dia da semana"
      points={salesByWeekday(metrics.daily).map(ordersPoint)}
      formatTick={count.format}
    />
  )
}
