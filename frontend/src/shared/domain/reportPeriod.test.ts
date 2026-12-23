import { describe, expect, it } from 'vitest'
import {
  addDays,
  defaultReportPeriod,
  inclusiveDays,
  MAX_REPORT_DAYS,
  parseReportDate,
  validateReportPeriod,
} from './reportPeriod'

describe('período de relatório', () => {
  it('limita a 366 dias', () => {
    expect(MAX_REPORT_DAYS).toBe(366)
  })

  it.each(['2026-02-30', '2027-13-01', '2027-00-10', '2026-04-31', 'ontem', '2026-1-1', ''])(
    'recusa a data inexistente ou mal formada "%s"',
    (text) => {
      expect(parseReportDate(text)).toBeNull()
    },
  )

  it('aceita 29/02 só em ano bissexto', () => {
    expect(parseReportDate('2028-02-29')).toBe('2028-02-29')
    expect(parseReportDate('2000-02-29')).toBe('2000-02-29')
    expect(parseReportDate('2027-02-29')).toBeNull()
    expect(parseReportDate('2100-02-29')).toBeNull()
  })

  it('conta os dois extremos, inclusive na virada de ano', () => {
    expect(inclusiveDays('2026-01-01', '2026-01-01')).toBe(1)
    expect(inclusiveDays('2026-12-31', '2027-01-01')).toBe(2)
    expect(inclusiveDays('2028-01-01', '2028-12-31')).toBe(366)
  })

  it('soma dias atravessando meses, anos e 29/02', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31')
  })

  it('valida ausência, formato, ordem e tamanho', () => {
    expect(validateReportPeriod('', '2026-01-01')).toBe('from_required')
    expect(validateReportPeriod('2026-01-01', '')).toBe('to_required')
    expect(validateReportPeriod('2026-02-30', '2026-03-01')).toBe('invalid_date')
    expect(validateReportPeriod('2026-03-01', '2027-13-01')).toBe('invalid_date')
    expect(validateReportPeriod('2026-03-02', '2026-03-01')).toBe('from_after_to')
    expect(validateReportPeriod('2026-03-01', '2026-03-01')).toBeNull()
  })

  it('aceita exatamente 366 dias e recusa 367', () => {
    expect(validateReportPeriod('2026-01-01', addDays('2026-01-01', 365))).toBeNull()
    expect(validateReportPeriod('2026-01-01', addDays('2026-01-01', 366))).toBe('too_long')
  })

  it('o padrão são os 30 dias inclusivos até a data UTC informada', () => {
    const period = defaultReportPeriod('2027-01-10')
    expect(period).toEqual({ from: '2026-12-12', to: '2027-01-10' })
    expect(inclusiveDays(period.from, period.to)).toBe(30)
  })
})
