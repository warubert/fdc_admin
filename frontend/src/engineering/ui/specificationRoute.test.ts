import { describe, expect, it } from 'vitest'
import { specificationHref, versionHref } from './specificationRoute'

describe('endereços da ficha técnica', () => {
  it('ficha da variante, com paginação a partir da página 2', () => {
    expect(specificationHref('p1', 'v1')).toBe('/produtos/p1/variantes/v1/ficha-tecnica')
    expect(specificationHref('p1', 'v1', 1)).toBe('/produtos/p1/variantes/v1/ficha-tecnica')
    expect(specificationHref('p1', 'v1', 3)).toBe(
      '/produtos/p1/variantes/v1/ficha-tecnica?pagina=3',
    )
  })

  it('versão', () => {
    expect(versionHref('p1', 'v1', 'x1')).toBe('/produtos/p1/variantes/v1/ficha-tecnica/x1')
  })
})
