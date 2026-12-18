import { describe, expect, it } from 'vitest'
import {
  PRODUCT_PAGE_SIZE,
  VARIANT_PAGE_SIZE,
  parseStatusParam,
  productsHref,
} from './productPagination'

describe('constantes', () => {
  it('25 itens por página em produtos e variantes', () => {
    expect(PRODUCT_PAGE_SIZE).toBe(25)
    expect(VARIANT_PAGE_SIZE).toBe(25)
  })
})

describe('parseStatusParam', () => {
  it('ausente é "Todos", sem normalizar', () => {
    expect(parseStatusParam(null)).toEqual({ status: null, normalized: false })
    expect(parseStatusParam(undefined)).toEqual({ status: null, normalized: false })
  })

  it.each([
    ['rascunho', 'draft'],
    ['ativo', 'active'],
    ['arquivado', 'archived'],
  ] as const)('%s → %s', (raw, status) => {
    expect(parseStatusParam(raw)).toEqual({ status, normalized: false })
  })

  it.each(['xyz', '', 'draft', 'Ativo', 'ativo '])('%j pede normalização', (raw) => {
    expect(parseStatusParam(raw)).toEqual({ status: null, normalized: true })
  })
})

describe('productsHref', () => {
  it('página 1 sem filtro não leva parâmetros', () => {
    expect(productsHref({ page: 1, status: null })).toBe('/produtos')
  })

  it('página maior que 1 vai como pagina', () => {
    expect(productsHref({ page: 3, status: null })).toBe('/produtos?pagina=3')
  })

  it('filtro vai como estado, em português', () => {
    expect(productsHref({ page: 1, status: 'archived' })).toBe('/produtos?estado=arquivado')
    expect(productsHref({ page: 2, status: 'active' })).toBe('/produtos?pagina=2&estado=ativo')
    expect(productsHref({ page: 1, status: 'draft' })).toBe('/produtos?estado=rascunho')
  })
})
