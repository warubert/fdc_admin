import { describe, expect, it } from 'vitest'
import { laborRate } from '../application/testing/fakeResourceGateways'
import type { LaborRate } from './rate'
import { minimumStart, rateTimeline } from './rateTimeline'

const TODAY = '2026-12-19'
const rate = (id: string, effectiveFrom: string, overrides: Partial<LaborRate> = {}) =>
  laborRate({ id, effectiveFrom, ...overrides })
const cancelled = (id: string, effectiveFrom: string) =>
  rate(id, effectiveFrom, { status: 'cancelled', cancelledAt: '2026-12-10T10:00:00Z' })

describe('rateTimeline', () => {
  it('sem taxas devolve lista vazia', () => {
    expect(rateTimeline([], TODAY)).toEqual([])
  })

  it('fim é a véspera da próxima taxa; a última não tem fim', () => {
    const rows = rateTimeline(
      [rate('a', '2026-01-01'), rate('b', '2026-06-01'), rate('c', '2027-01-01')],
      TODAY,
    )
    expect(rows.map((row) => [row.rate.id, row.endsOn, row.situation])).toEqual([
      ['a', '2026-05-31', 'ended'],
      ['b', '2026-12-31', 'current'],
      ['c', null, 'future'],
    ])
  })

  it('canceladas não entram no cálculo do fim e ficam sem fim', () => {
    const rows = rateTimeline(
      [rate('a', '2026-01-01'), cancelled('x', '2026-03-01'), rate('b', '2026-06-01')],
      TODAY,
    )
    expect(rows.map((row) => [row.rate.id, row.endsOn, row.situation])).toEqual([
      ['a', '2026-05-31', 'ended'],
      ['x', null, 'cancelled'],
      ['b', null, 'current'],
    ])
  })

  it('taxa que começa hoje é vigente', () => {
    const rows = rateTimeline([rate('a', '2026-01-01'), rate('b', TODAY)], TODAY)
    expect(rows.map((row) => row.situation)).toEqual(['ended', 'current'])
  })

  it('só há vigente entre as não canceladas com início até hoje', () => {
    const rows = rateTimeline([rate('a', '2027-01-01')], TODAY)
    expect(rows[0].situation).toBe('future')
  })

  it('cancellable só para futura', () => {
    const rows = rateTimeline(
      [rate('a', '2026-01-01'), rate('b', '2027-01-01'), cancelled('c', '2027-06-01')],
      TODAY,
    )
    expect(rows.map((row) => row.cancellable)).toEqual([false, true, false])
  })

  it('ordena por início sem depender da ordem de entrada', () => {
    const rows = rateTimeline([rate('b', '2026-06-01'), rate('a', '2026-01-01')], TODAY)
    expect(rows.map((row) => row.rate.id)).toEqual(['a', 'b'])
    expect(rows[0].endsOn).toBe('2026-05-31')
  })
})

describe('minimumStart', () => {
  it('sem taxas é 2000-01-01', () => {
    expect(minimumStart([], TODAY)).toBe('2000-01-01')
  })

  it('só com canceladas é 2000-01-01', () => {
    expect(minimumStart([cancelled('x', '2026-03-01')], TODAY)).toBe('2000-01-01')
  })

  it('é o maior entre o dia seguinte ao início da última e hoje', () => {
    expect(minimumStart([rate('a', '2026-01-01')], TODAY)).toBe(TODAY)
    expect(minimumStart([rate('a', '2027-01-01')], TODAY)).toBe('2027-01-02')
  })

  it('ignora canceladas posteriores', () => {
    expect(minimumStart([rate('a', '2026-01-01'), cancelled('x', '2028-01-01')], TODAY)).toBe(TODAY)
  })
})
