import { describe, expect, it } from 'vitest'
import { costFilterParam, parseCostFilter, VALUATION_PATH, valuationHref } from './valuationRoute'

describe('endereços da valorização', () => {
  it('lista da loja', () => {
    expect(VALUATION_PATH).toBe('/custos/estoque')
    expect(valuationHref({ page: 1, hasCost: null })).toBe('/custos/estoque')
    expect(valuationHref({ page: 3, hasCost: null })).toBe('/custos/estoque?pagina=3')
    expect(valuationHref({ page: 1, hasCost: true })).toBe('/custos/estoque?custo=com')
    expect(valuationHref({ page: 2, hasCost: false })).toBe('/custos/estoque?custo=sem&pagina=2')
  })

  it('filtro de custo', () => {
    expect(parseCostFilter(null)).toEqual({ hasCost: null, normalized: false })
    expect(parseCostFilter('com')).toEqual({ hasCost: true, normalized: false })
    expect(parseCostFilter('sem')).toEqual({ hasCost: false, normalized: false })
    expect(parseCostFilter('talvez')).toEqual({ hasCost: null, normalized: true })
    expect(parseCostFilter('')).toEqual({ hasCost: null, normalized: true })
    expect(costFilterParam(true)).toBe('com')
    expect(costFilterParam(false)).toBe('sem')
    expect(costFilterParam(null)).toBe('')
  })
})
