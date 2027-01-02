import { describe, expect, it } from 'vitest'
import { chartScale, labelStep } from './chartScale'

describe('chartScale', () => {
  it('usa marcas redondas que cobrem o maior valor', () => {
    expect(chartScale([3, 7])).toEqual({ min: 0, max: 8, ticks: [0, 2, 4, 6, 8] })
    expect(chartScale([90_000])).toEqual({
      min: 0,
      max: 100_000,
      ticks: [0, 50_000, 100_000],
    })
  })

  it('nunca divide uma unidade', () => {
    expect(chartScale([1]).ticks).toEqual([0, 1])
    expect(chartScale([2]).ticks).toEqual([0, 1, 2])
  })

  it('inclui o zero e desce para valores negativos', () => {
    expect(chartScale([-30, 100])).toEqual({ min: -50, max: 100, ticks: [-50, 0, 50, 100] })
  })

  it('sem valores, só a linha de base', () => {
    expect(chartScale([])).toEqual({ min: 0, max: 1, ticks: [0] })
    expect(chartScale([0, 0])).toEqual({ min: 0, max: 1, ticks: [0] })
  })
})

describe('labelStep', () => {
  it('mostra mais rótulos curtos do que longos', () => {
    expect(labelStep(['1', '2', '31'])).toBe(1)
    expect(labelStep(Array.from({ length: 31 }, (_, index) => String(index + 1)))).toBe(3)
    expect(labelStep(Array.from({ length: 30 }, () => '30/11'))).toBe(5)
  })
})
