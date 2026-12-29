// Endereço (`de`, `ate`, `produtos`) ↔ consulta dos indicadores (research R3 e R11).
import {
  defaultReportPeriod,
  parseReportDate,
  validateReportPeriod,
  type PeriodError,
} from '../../shared/domain/reportPeriod'

export interface MetricsQuery {
  readonly from: string
  readonly to: string
  readonly top: number
}

export interface ParsedMetricsQuery extends MetricsQuery {
  /** Datas bem formadas mas recusadas (invertidas ou longas demais): não se consulta. */
  readonly periodError: PeriodError | null
  /** O endereço tinha valores inválidos, substituídos pelos padrões. */
  readonly normalized: boolean
}

export const DEFAULT_TOP = 10
const MAX_TOP = 50
export const TOP_OPTIONS: readonly number[] = [5, 10, 20, 50]

export function parseMetricsParams(search: URLSearchParams, today: string): ParsedMetricsQuery {
  const rawFrom = search.get('de')
  const rawTo = search.get('ate')
  const given = rawFrom !== null || rawTo !== null
  const wellFormed =
    rawFrom !== null && rawTo !== null && !!parseReportDate(rawFrom) && !!parseReportDate(rawTo)
  const period = wellFormed ? { from: rawFrom, to: rawTo } : defaultReportPeriod(today)

  const rawTop = search.get('produtos')
  const validTop = rawTop !== null && /^[1-9][0-9]?$/.test(rawTop) && Number(rawTop) <= MAX_TOP

  return {
    ...period,
    top: validTop ? Number(rawTop) : DEFAULT_TOP,
    periodError: validateReportPeriod(period.from, period.to),
    normalized: (given && !wellFormed) || (rawTop !== null && !validTop),
  }
}

export function metricsSearch({ from, to, top }: MetricsQuery): string {
  const params = new URLSearchParams({ de: from, ate: to })
  if (top !== DEFAULT_TOP) params.set('produtos', String(top))
  return `?${params}`
}

/** Chave da consulta no slice. */
export const metricsKey = ({ from, to, top }: MetricsQuery): string => `${from}|${to}|${top}`

export const topOptions = (current: number): number[] =>
  TOP_OPTIONS.includes(current) ? [...TOP_OPTIONS] : [...TOP_OPTIONS, current].sort((a, b) => a - b)
