import { describe, expect, it } from 'vitest'
import {
  CIVIL_MAX,
  CIVIL_MIN,
  formatCivilDate,
  isCivilDate,
  nextDay,
  previousDay,
  utcToday,
} from './civilDate'

describe('utcToday', () => {
  it('23:30 em Brasília já é o dia seguinte em UTC', () => {
    // 2026-12-19T23:30-03:00 = 2026-12-20T02:30Z
    expect(utcToday(Date.UTC(2026, 11, 20, 2, 30))).toBe('2026-12-20')
  })

  it('usa a data UTC do instante', () => {
    expect(utcToday(Date.UTC(2026, 11, 19, 12))).toBe('2026-12-19')
    expect(utcToday(Date.UTC(2026, 11, 19, 23, 59, 59))).toBe('2026-12-19')
  })
})

describe('isCivilDate', () => {
  it.each(['2000-01-01', '9999-12-31', '2024-02-29', '2026-12-19'])('aceita %s', (value) =>
    expect(isCivilDate(value)).toBe(true),
  )

  it.each([
    '2026-02-30',
    '2023-02-29',
    '1999-12-31',
    '2026-13-01',
    '2026-00-10',
    '2026-1-1',
    '26-01-01',
    '2026-12-19T00:00:00Z',
    '',
    '10000-01-01',
  ])('recusa %s', (value) => expect(isCivilDate(value)).toBe(false))

  it('expõe os limites', () => {
    expect(CIVIL_MIN).toBe('2000-01-01')
    expect(CIVIL_MAX).toBe('9999-12-31')
  })
})

describe('formatCivilDate', () => {
  it('formata como DD/MM/AAAA por texto', () => {
    expect(formatCivilDate('2026-12-01')).toBe('01/12/2026')
  })
})

describe('previousDay e nextDay', () => {
  it('viram mês, ano e ano bissexto', () => {
    expect(previousDay('2026-03-01')).toBe('2026-02-28')
    expect(previousDay('2024-03-01')).toBe('2024-02-29')
    expect(previousDay('2027-01-01')).toBe('2026-12-31')
    expect(nextDay('2026-12-31')).toBe('2027-01-01')
    expect(nextDay('2024-02-28')).toBe('2024-02-29')
    expect(nextDay('2024-02-29')).toBe('2024-03-01')
    expect(nextDay('2026-01-31')).toBe('2026-02-01')
  })

  it('nextDay não passa do limite', () => {
    expect(nextDay('9999-12-31')).toBe('9999-12-31')
  })
})
