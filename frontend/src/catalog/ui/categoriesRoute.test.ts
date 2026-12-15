import { describe, expect, it } from 'vitest'
import { categoriesHref } from './categoriesRoute'

describe('categoriesHref', () => {
  it('a primeira página não leva parâmetro', () => {
    expect(categoriesHref(1)).toBe('/categorias')
  })
  it('as demais levam `pagina`', () => {
    expect(categoriesHref(3)).toBe('/categorias?pagina=3')
  })
})
