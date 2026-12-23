// Período dos relatórios (research R4): datas civis `AAAA-MM-DD` em UTC e no máximo 366 dias
// inclusivos, a mesma regra do backend. Só aritmética inteira de calendário, sem `Date`.

export const MAX_REPORT_DAYS = 366
const DEFAULT_REPORT_DAYS = 30

export type PeriodError =
  'from_required' | 'to_required' | 'invalid_date' | 'from_after_to' | 'too_long'

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/

interface CivilParts {
  readonly year: number
  readonly month: number
  readonly day: number
}

const isLeap = (year: number) => year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
const daysInMonth = (year: number, month: number) =>
  month === 2 && isLeap(year) ? 29 : MONTH_DAYS[month - 1]

function parts(text: string): CivilParts | null {
  const match = DATE.exec(text)
  if (!match) return null
  const year = +match[1]
  const month = +match[2]
  const day = +match[3]
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null
  return { year, month, day }
}

/** A própria data quando existe no calendário; senão `null`. */
export function parseReportDate(text: string): string | null {
  return parts(text) ? text : null
}

/** Dias desde 1970-01-01 (algoritmo "days from civil"). */
function epochDay({ year, month, day }: CivilParts): number {
  const shifted = month <= 2 ? year - 1 : year
  const era = Math.floor(shifted / 400)
  const yearOfEra = shifted - era * 400
  const dayOfYear = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1
  const dayOfEra =
    yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear
  return era * 146097 + dayOfEra - 719468
}

function civilDate(epoch: number): string {
  const shifted = epoch + 719468
  const era = Math.floor(shifted / 146097)
  const dayOfEra = shifted - era * 146097
  const yearOfEra = Math.floor(
    (dayOfEra -
      Math.floor(dayOfEra / 1460) +
      Math.floor(dayOfEra / 36524) -
      Math.floor(dayOfEra / 146096)) /
      365,
  )
  const dayOfYear =
    dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100))
  const shiftedMonth = Math.floor((5 * dayOfYear + 2) / 153)
  const day = dayOfYear - Math.floor((153 * shiftedMonth + 2) / 5) + 1
  const month = shiftedMonth < 10 ? shiftedMonth + 3 : shiftedMonth - 9
  const year = yearOfEra + era * 400 + (month <= 2 ? 1 : 0)
  const pad = (value: number, size: number) => String(value).padStart(size, '0')
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`
}

/** `date` (válida) deslocada de `days` dias. */
export function addDays(date: string, days: number): string {
  const value = parts(date)
  return value ? civilDate(epochDay(value) + days) : date
}

/** Dias do período contando os dois extremos (datas válidas). */
export function inclusiveDays(from: string, to: string): number {
  return epochDay(parts(to)!) - epochDay(parts(from)!) + 1
}

export function validateReportPeriod(from: string, to: string): PeriodError | null {
  if (from === '') return 'from_required'
  if (to === '') return 'to_required'
  if (!parts(from) || !parts(to)) return 'invalid_date'
  const days = inclusiveDays(from, to)
  if (days < 1) return 'from_after_to'
  return days > MAX_REPORT_DAYS ? 'too_long' : null
}

/** Os últimos 30 dias inclusivos até `todayUtc`. */
export function defaultReportPeriod(todayUtc: string): { from: string; to: string } {
  return { from: addDays(todayUtc, 1 - DEFAULT_REPORT_DAYS), to: todayUtc }
}
