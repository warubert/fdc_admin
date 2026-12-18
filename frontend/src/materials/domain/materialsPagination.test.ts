import { describe, expect, it } from 'vitest'
import {
  MATERIAL_CATEGORY_INDEX_MAX_PAGES,
  MATERIAL_CATEGORY_INDEX_PAGE_SIZE,
  MATERIAL_CATEGORY_PAGE_SIZE,
  MATERIAL_PAGE_SIZE,
  materialCategoriesHref,
  materialHref,
  materialsHref,
  parseMaterialStatusParam,
} from './materialsPagination'

describe('materialsPagination', () => {
  it('define os tamanhos de página', () => {
    expect(MATERIAL_PAGE_SIZE).toBe(25)
    expect(MATERIAL_CATEGORY_PAGE_SIZE).toBe(25)
    expect(MATERIAL_CATEGORY_INDEX_PAGE_SIZE).toBe(100)
    expect(MATERIAL_CATEGORY_INDEX_MAX_PAGES).toBe(10)
  })

  it('lê o filtro de estado do endereço', () => {
    expect(parseMaterialStatusParam('ativo')).toEqual({ status: 'active', normalized: false })
    expect(parseMaterialStatusParam('inativo')).toEqual({ status: 'inactive', normalized: false })
    expect(parseMaterialStatusParam(null)).toEqual({ status: null, normalized: false })
    expect(parseMaterialStatusParam(undefined)).toEqual({ status: null, normalized: false })
    expect(parseMaterialStatusParam('x')).toEqual({ status: null, normalized: true })
  })

  it('monta os endereços sem parâmetros desnecessários', () => {
    expect(materialsHref({ page: 1, status: null })).toBe('/materiais')
    expect(materialsHref({ page: 3, status: null })).toBe('/materiais?pagina=3')
    expect(materialsHref({ page: 1, status: 'inactive' })).toBe('/materiais?estado=inativo')
    expect(materialsHref({ page: 2, status: 'active' })).toBe('/materiais?pagina=2&estado=ativo')
    expect(materialCategoriesHref(1)).toBe('/materiais/categorias')
    expect(materialCategoriesHref(4)).toBe('/materiais/categorias?pagina=4')
    expect(materialHref('a b/c')).toBe('/materiais/a%20b%2Fc')
  })
})
