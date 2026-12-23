import { describe, expect, it } from 'vitest'
import { toOutputReportPage } from './outputReportDto'
import { VARIANT_ID } from './testing/rawProduction'

const row = (overrides: Record<string, unknown> = {}) => ({
  day: '2026-12-20',
  variant_id: VARIANT_ID,
  good_quantity: 8,
  scrap_quantity: 1,
  extra: 'x',
  ...overrides,
})
const page = (items: unknown[], overrides: Record<string, unknown> = {}) => ({
  items,
  limit: 50,
  offset: 0,
  total: items.length,
  ...overrides,
})

describe('toOutputReportPage', () => {
  it('converte as linhas e descarta campos extras', () => {
    expect(toOutputReportPage(page([row()], { total: 7 }))).toEqual({
      items: [{ day: '2026-12-20', variantId: VARIANT_ID, goodQuantity: 8, scrapQuantity: 1 }],
      limit: 50,
      offset: 0,
      total: 7,
    })
  })

  it.each([
    ['peças boas fracionárias', row({ good_quantity: 1.5 })],
    ['refugo como texto', row({ scrap_quantity: '1' })],
    ['dia inválido', row({ day: '2026-12-20T00:00:00Z' })],
    ['variante ausente', row({ variant_id: undefined })],
  ])('%s → null', (_, value) => {
    expect(toOutputReportPage(page([value]))).toBeNull()
  })

  it('página sem total ou sem lista → null', () => {
    expect(toOutputReportPage(page([], { total: undefined }))).toBeNull()
    expect(toOutputReportPage({ items: null, limit: 50, offset: 0, total: 0 })).toBeNull()
  })
})
