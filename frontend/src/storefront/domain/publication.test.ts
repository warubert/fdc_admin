import { describe, expect, it } from 'vitest'
import {
  canOfferPublish,
  canOfferUnpublish,
  publicationView,
  type ProductPublication,
} from './publication'

const publication = (overrides: Partial<ProductPublication> = {}): ProductPublication => ({
  productId: 'p1',
  published: false,
  publishedAt: null,
  catalogStatus: 'active',
  visible: false,
  ...overrides,
})

describe('publicationView', () => {
  it.each([
    ['not_published', { published: false, visible: false }],
    ['visible', { published: true, visible: true }],
    ['hidden', { published: true, visible: false }],
  ] as const)('%s', (view, overrides) => {
    expect(publicationView(publication(overrides))).toBe(view)
  })
})

describe('ações oferecidas', () => {
  it.each([
    ['active', false, true, false],
    ['draft', false, false, false],
    ['archived', false, false, false],
    ['active', true, false, true],
    ['archived', true, false, true],
  ] as const)('%s publicado=%s', (catalogStatus, published, publish, unpublish) => {
    const state = publication({ catalogStatus, published })
    expect(canOfferPublish(state)).toBe(publish)
    expect(canOfferUnpublish(state)).toBe(unpublish)
  })
})
