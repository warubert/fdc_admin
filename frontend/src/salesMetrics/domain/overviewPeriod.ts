// Período da visão geral: o mês atual por padrão, atalhos e datas livres no endereço (`de`, `ate`).
import {
  addDays,
  parseReportDate,
  validateReportPeriod,
  type PeriodError,
} from '../../shared/domain/reportPeriod'

export interface OverviewPeriod {
  readonly from: string
  readonly to: string
}

export type OverviewPreset = 'month' | 'last_month' | 'last_7' | 'last_30' | 'year'

export const OVERVIEW_PRESETS: readonly { id: OverviewPreset; label: string }[] = [
  { id: 'month', label: 'Este mês' },
  { id: 'last_month', label: 'Mês passado' },
  { id: 'last_7', label: 'Últimos 7 dias' },
  { id: 'last_30', label: 'Últimos 30 dias' },
  { id: 'year', label: 'Este ano' },
]

const firstOfMonth = (date: string) => `${date.slice(0, 8)}01`

/** O mês civil inteiro de `date`: 31 dias depois do dia 1º é sempre o mês seguinte. */
function monthOf(date: string): OverviewPeriod {
  const from = firstOfMonth(date)
  return { from, to: addDays(firstOfMonth(addDays(from, 31)), -1) }
}

export function overviewPresetPeriod(preset: OverviewPreset, today: string): OverviewPeriod {
  switch (preset) {
    case 'month':
      return monthOf(today)
    case 'last_month':
      return monthOf(addDays(firstOfMonth(today), -1))
    case 'last_7':
      return { from: addDays(today, -6), to: today }
    case 'last_30':
      return { from: addDays(today, -29), to: today }
    case 'year':
      return { from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` }
  }
}

/** O atalho que corresponde ao período, ou `null` para datas livres. */
export const overviewPresetOf = ({ from, to }: OverviewPeriod, today: string) =>
  OVERVIEW_PRESETS.find(({ id }) => {
    const period = overviewPresetPeriod(id, today)
    return period.from === from && period.to === to
  })?.id ?? null

export function parseOverviewParams(
  search: URLSearchParams,
  today: string,
): OverviewPeriod & { readonly periodError: PeriodError | null } {
  const from = search.get('de')
  const to = search.get('ate')
  const period =
    from !== null && to !== null && parseReportDate(from) && parseReportDate(to)
      ? { from, to }
      : overviewPresetPeriod('month', today)
  return { ...period, periodError: validateReportPeriod(period.from, period.to) }
}

export const overviewSearch = ({ from, to }: OverviewPeriod) =>
  `?${new URLSearchParams({ de: from, ate: to })}`
