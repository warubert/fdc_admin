// Datas civis `AAAA-MM-DD` (sem fuso) e o "hoje" em UTC. A ordem lexicográfica é a ordem do
// calendário. Sem dependência de React, Next, Redux ou HTTP.
import type { CivilDate } from './rate'

export const CIVIL_MIN: CivilDate = '2000-01-01'
export const CIVIL_MAX: CivilDate = '9999-12-31'

const SHAPE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/

function atMidnight(date: CivilDate): Date {
  return new Date(`${date}T00:00:00Z`)
}

/** Data de calendário real (ex.: 2026-02-30 não existe), no formato `AAAA-MM-DD`. */
export function isRealDate(value: string): boolean {
  if (!SHAPE.test(value)) return false
  const parsed = atMidnight(value)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

/** Data real entre `2000-01-01` e `9999-12-31`. */
export function isCivilDate(value: string): value is CivilDate {
  return isRealDate(value) && value >= CIVIL_MIN && value <= CIVIL_MAX
}

/** A data UTC de um instante (o "hoje" do servidor). */
export function utcToday(nowMs: number): CivilDate {
  return new Date(nowMs).toISOString().slice(0, 10)
}

/** "2026-12-01" → "01/12/2026", por texto. */
export function formatCivilDate(date: CivilDate): string {
  const [year, month, day] = date.split('-')
  return `${day}/${month}/${year}`
}

function shift(date: CivilDate, days: number): CivilDate {
  const moved = atMidnight(date)
  moved.setUTCDate(moved.getUTCDate() + days)
  return moved.toISOString().slice(0, 10)
}

export const previousDay = (date: CivilDate): CivilDate => shift(date, -1)

/** O dia seguinte; no limite superior do calendário, a própria data. */
export function nextDay(date: CivilDate): CivilDate {
  return date >= CIVIL_MAX ? CIVIL_MAX : shift(date, 1)
}
