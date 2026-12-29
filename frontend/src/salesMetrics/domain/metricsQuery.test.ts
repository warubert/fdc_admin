import { describe, expect, it } from 'vitest'
import {
  metricsKey,
  metricsSearch,
  parseMetricsParams,
  TOP_OPTIONS,
  topOptions,
} from './metricsQuery'

const TODAY = '2026-12-29'
const DEFAULT_PERIOD = { from: '2026-11-30', to: TODAY }
const parse = (search: string) => parseMetricsParams(new URLSearchParams(search), TODAY)

describe('parseMetricsParams', () => {
  it('sem parâmetros: os últimos 30 dias até hoje e 10 produtos, sem normalização', () => {
    expect(parse('')).toEqual({ ...DEFAULT_PERIOD, top: 10, periodError: null, normalized: false })
  })

  it('usa o período e a quantidade do endereço', () => {
    expect(parse('de=2026-01-01&ate=2026-01-31&produtos=50')).toEqual({
      from: '2026-01-01',
      to: '2026-01-31',
      top: 50,
      periodError: null,
      normalized: false,
    })
    expect(parse('de=2026-01-01&ate=2026-01-01&produtos=1').top).toBe(1)
  })

  it.each([
    'de=2026-01-01',
    'ate=2026-01-31',
    'de=2026-02-30&ate=2026-03-01',
    'de=01/01/2026&ate=2026-01-31',
    'de=2026-01-01&ate=',
  ])('data ausente ou mal formada (%s): período padrão, normalizado', (search) => {
    expect(parse(search)).toMatchObject({ ...DEFAULT_PERIOD, normalized: true })
  })

  it.each(['0', '51', 'abc', '07', '-1', '1.5', ''])(
    'produtos=%j vira 10, normalizado',
    (value) => {
      expect(parse(`produtos=${value}`)).toMatchObject({ top: 10, normalized: true })
    },
  )

  it('período invertido é mantido com erro', () => {
    expect(parse('de=2026-02-01&ate=2026-01-01')).toMatchObject({
      from: '2026-02-01',
      to: '2026-01-01',
      periodError: 'from_after_to',
      normalized: false,
    })
  })

  it('366 dias são aceitos e 367 recusados', () => {
    expect(parse('de=2024-01-01&ate=2024-12-31').periodError).toBeNull()
    expect(parse('de=2024-01-01&ate=2025-01-01').periodError).toBe('too_long')
  })
})

describe('metricsSearch, metricsKey e topOptions', () => {
  const period = { from: '2026-12-01', to: '2026-12-29' }

  it('monta o endereço omitindo produtos=10', () => {
    expect(metricsSearch({ ...period, top: 10 })).toBe('?de=2026-12-01&ate=2026-12-29')
    expect(metricsSearch({ ...period, top: 5 })).toBe('?de=2026-12-01&ate=2026-12-29&produtos=5')
  })

  it('a chave identifica período e quantidade', () => {
    expect(metricsKey({ ...period, top: 7 })).toBe('2026-12-01|2026-12-29|7')
  })

  it('acrescenta um valor válido fora da lista, em ordem', () => {
    expect(TOP_OPTIONS).toEqual([5, 10, 20, 50])
    expect(topOptions(10)).toEqual([5, 10, 20, 50])
    expect(topOptions(7)).toEqual([5, 7, 10, 20, 50])
    expect(topOptions(1)).toEqual([1, 5, 10, 20, 50])
  })
})
