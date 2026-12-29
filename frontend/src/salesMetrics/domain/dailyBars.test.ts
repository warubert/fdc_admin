import { describe, expect, it, vi } from 'vitest'
import { dailyBarWidths } from './dailyBars'

const days = (...totals: string[]) =>
  totals.map((total, index) => ({ date: `2026-12-0${index + 1}`, orders: 1, total }))

describe('dailyBarWidths', () => {
  it('o maior total é 100 e os demais são proporcionais, na mesma ordem', () => {
    expect(dailyBarWidths(days('150.00', '300.00', '0.00'))).toEqual([50, 100, 0])
  })

  it('trunca', () => {
    expect(dailyBarWidths(days('1.00', '3.00', '2.00'))).toEqual([33, 100, 66])
  })

  it('todos zero (ou nenhum dia): tudo zero', () => {
    expect(dailyBarWidths(days('0.00', '0.00'))).toEqual([0, 0])
    expect(dailyBarWidths([])).toEqual([])
  })

  it('continua exato acima do inteiro seguro', () => {
    // Em ponto flutuante, os dois valores seriam iguais (100 e 100).
    expect(dailyBarWidths(days('90071992547409.93', '9007199254740993000.00'))).toEqual([0, 100])
    expect(dailyBarWidths(days('900719925474099299.99', '900719925474099300.00'))).toEqual([
      99, 100,
    ])
  })

  it('não converte o texto monetário em número', () => {
    const parseFloatSpy = vi.spyOn(Number, 'parseFloat')
    const globalSpy = vi.spyOn(globalThis, 'parseFloat')
    dailyBarWidths(days('10.00', '20.00'))
    expect(parseFloatSpy).not.toHaveBeenCalled()
    expect(globalSpy).not.toHaveBeenCalled()
    vi.restoreAllMocks()
  })
})
