import { describe, expect, it } from 'vitest'
import { toOutputReportPage } from './outputReportDto'
import { VARIANT_ID } from './testing/rawProduction'

const PRODUCT_ID = '22222222-2222-4222-8222-222222222222'

const row = (overrides: Record<string, unknown> = {}) => ({
  day: '2026-12-20',
  variant_id: VARIANT_ID,
  sku: 'CAM-P-AZUL',
  product_id: PRODUCT_ID,
  product_name: 'Camiseta básica',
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
      items: [
        {
          day: '2026-12-20',
          variantId: VARIANT_ID,
          sku: 'CAM-P-AZUL',
          productId: PRODUCT_ID,
          productName: 'Camiseta básica',
          goodQuantity: 8,
          scrapQuantity: 1,
        },
      ],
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
    ['sku ausente', row({ sku: undefined })],
    ['sku nulo', row({ sku: null })],
    ['produto vazio', row({ product_id: '' })],
    ['nome do produto ausente', row({ product_name: undefined })],
  ])('%s → null', (_, value) => {
    expect(toOutputReportPage(page([value]))).toBeNull()
  })

  it('página sem total ou sem lista → null', () => {
    expect(toOutputReportPage(page([], { total: undefined }))).toBeNull()
    expect(toOutputReportPage({ items: null, limit: 50, offset: 0, total: 0 })).toBeNull()
  })
})
