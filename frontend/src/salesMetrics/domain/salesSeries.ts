// Séries dos gráficos da visão geral: por dia, por mês nos períodos longos e por dia da semana.
import { formatDateText } from '../../shared/domain/dateText'
import { fromCents, toCents } from './moneyCents'
import type { DailyMetrics, SalesCosts } from './salesMetrics'

export type PointCosts = Pick<SalesCosts, 'cost' | 'profit' | 'unitsWithCost' | 'unitsWithoutCost'>

export interface SalesPoint {
  readonly key: string
  /** Rótulo curto do eixo. */
  readonly label: string
  /** Nome por extenso, na dica e na tabela. */
  readonly title: string
  readonly orders: number
  readonly total: string
  /** `null` para quem não vê custos. */
  readonly costs: PointCosts | null
}

/** Acima disso as colunas diárias ficam finas demais: agrupa por mês. */
const MAX_DAILY_POINTS = 92

const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

const WEEKDAYS = [
  { label: 'seg', title: 'segunda-feira' },
  { label: 'ter', title: 'terça-feira' },
  { label: 'qua', title: 'quarta-feira' },
  { label: 'qui', title: 'quinta-feira' },
  { label: 'sex', title: 'sexta-feira' },
  { label: 'sáb', title: 'sábado' },
  { label: 'dom', title: 'domingo' },
]

const sumMoney = (values: readonly string[]) =>
  fromCents(values.reduce((total, value) => total + toCents(value), BigInt(0)))
const sumUnits = (values: readonly number[]) => values.reduce((total, value) => total + value, 0)

/** Lucro desconhecido só quando nenhum dia do grupo tem peça com custo. */
function sumCosts(days: readonly DailyMetrics[]): PointCosts | null {
  const costs = days.flatMap((day) => day.costs ?? [])
  if (costs.length === 0) return null
  const profits = costs.flatMap(({ profit }) => profit ?? [])
  return {
    cost: sumMoney(costs.map(({ cost }) => cost)),
    profit: profits.length === 0 ? null : sumMoney(profits),
    unitsWithCost: sumUnits(costs.map(({ unitsWithCost }) => unitsWithCost)),
    unitsWithoutCost: sumUnits(costs.map(({ unitsWithoutCost }) => unitsWithoutCost)),
  }
}

const sum = (days: readonly DailyMetrics[]) => ({
  orders: sumUnits(days.map(({ orders }) => orders)),
  total: sumMoney(days.map(({ total }) => total)),
  costs: sumCosts(days),
})

const monthKey = (day: DailyMetrics) => day.date.slice(0, 7)

/** O período mostrado por mês, e não por dia. */
export const isMonthly = (daily: readonly DailyMetrics[]) => daily.length > MAX_DAILY_POINTS

export function groupSales(daily: readonly DailyMetrics[]): SalesPoint[] {
  const months = [...new Set(daily.map(monthKey))]
  if (!isMonthly(daily))
    return daily.map((day) => ({
      key: day.date,
      label:
        months.length === 1
          ? String(Number(day.date.slice(8)))
          : formatDateText(day.date).slice(0, 5),
      title: formatDateText(day.date),
      ...sum([day]),
    }))
  const sameYear = new Set(months.map((month) => month.slice(0, 4))).size === 1
  return months.map((key) => {
    const name = MONTHS[Number(key.slice(5)) - 1]
    const short = name.slice(0, 3)
    return {
      key,
      label: sameYear ? short : `${short}/${key.slice(2, 4)}`,
      title: `${name} de ${key.slice(0, 4)}`,
      ...sum(daily.filter((day) => monthKey(day) === key)),
    }
  })
}

/** 0 = segunda-feira. */
const weekdayOf = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7

export const salesByWeekday = (daily: readonly DailyMetrics[]): SalesPoint[] =>
  WEEKDAYS.map((weekday, index) => ({
    key: weekday.label,
    ...weekday,
    ...sum(daily.filter((day) => weekdayOf(day.date) === index)),
  }))
