import { describe, expect, it } from 'vitest'
import {
  OVERVIEW_PRESETS,
  overviewPresetOf,
  overviewPresetPeriod,
  parseOverviewParams,
} from './overviewPeriod'

const TODAY = '2026-12-29'
const parse = (query: string, today = TODAY) =>
  parseOverviewParams(new URLSearchParams(query), today)

describe('período da visão geral', () => {
  it('por padrão é o mês atual inteiro', () => {
    expect(parse('')).toEqual({ from: '2026-12-01', to: '2026-12-31', periodError: null })
    expect(parse('', '2028-02-10')).toMatchObject({ from: '2028-02-01', to: '2028-02-29' })
  })

  it('usa as datas do endereço e volta ao padrão com valores ilegíveis ou incompletos', () => {
    expect(parse('de=2026-11-05&ate=2026-11-20')).toMatchObject({
      from: '2026-11-05',
      to: '2026-11-20',
    })
    for (const query of ['de=x&ate=2026-11-20', 'de=2026-11-05', 'ate=2026-02-30&de=2026-02-01'])
      expect(parse(query)).toMatchObject({ from: '2026-12-01', to: '2026-12-31' })
  })

  it('período invertido ou longo demais é mantido com o erro', () => {
    expect(parse('de=2026-12-10&ate=2026-12-01').periodError).toBe('from_after_to')
    expect(parse('de=2025-01-01&ate=2026-12-01').periodError).toBe('too_long')
  })

  it('calcula cada atalho, inclusive na virada do ano', () => {
    const periods = (today: string) =>
      OVERVIEW_PRESETS.map(({ id }) => {
        const { from, to } = overviewPresetPeriod(id, today)
        return `${id} ${from} ${to}`
      })
    expect(periods('2027-01-02')).toEqual([
      'month 2027-01-01 2027-01-31',
      'last_month 2026-12-01 2026-12-31',
      'last_7 2026-12-27 2027-01-02',
      'last_30 2026-12-04 2027-01-02',
      'year 2027-01-01 2027-12-31',
    ])
  })

  it('reconhece o atalho do período mostrado', () => {
    expect(overviewPresetOf({ from: '2026-12-01', to: '2026-12-31' }, TODAY)).toBe('month')
    expect(overviewPresetOf({ from: '2026-12-01', to: '2026-12-30' }, TODAY)).toBeNull()
  })
})
