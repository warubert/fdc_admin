import { describe, expect, it } from 'vitest'
import { publishedProduct } from '../application/testing/fakeStorefrontGateway'
import { resolveNames } from './productNames'

describe('resolveNames', () => {
  it('usa os publicados, depois o catálogo, e marca o resto como sem nome', () => {
    const published = [
      publishedProduct({ productId: 'a', name: 'Camiseta', visible: true }),
      publishedProduct({ productId: 'b', name: 'Calça', visible: false }),
    ]
    expect(
      resolveNames(['a', 'b', 'c', 'd'], published, (id) => (id === 'c' ? 'Meia' : null)),
    ).toEqual({
      a: { name: 'Camiseta', visible: true },
      b: { name: 'Calça', visible: false },
      c: { name: 'Meia', visible: false },
      d: { name: null, visible: false },
    })
  })
})
