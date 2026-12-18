import { describe, expect, it } from 'vitest'
import {
  draftFromProduct,
  isProductId,
  isProductDraftDirty,
  needsActiveVariantHint,
  productStatusLabel,
  productTransitions,
  toCreateProductInput,
  toUpdateProductInput,
  validateProductDraft,
  type Product,
} from './product'

const product: Product = {
  id: 'p1',
  name: 'Camiseta básica',
  slug: 'camiseta-basica',
  status: 'draft',
  activeVariantCount: 0,
}

describe('validateProductDraft', () => {
  it.each(['', '   ', '\t'])('nome %j é obrigatório', (name) => {
    expect(validateProductDraft({ name, slug: '' })).toEqual({ name: 'required' })
  })

  it('aceita nome com conteúdo e slug em branco', () => {
    expect(validateProductDraft({ name: ' Camiseta ', slug: '' })).toEqual({})
  })
})

describe('toCreateProductInput', () => {
  it('slug em branco vira null (o servidor gera)', () => {
    expect(toCreateProductInput({ name: 'Camiseta', slug: '  ' })).toEqual({
      name: 'Camiseta',
      slug: null,
    })
  })

  it('envia nome e slug como digitados', () => {
    expect(toCreateProductInput({ name: ' Camiseta ', slug: 'cam' })).toEqual({
      name: ' Camiseta ',
      slug: 'cam',
    })
  })
})

describe('toUpdateProductInput', () => {
  it('slug em branco vira null (o servidor mantém o atual)', () => {
    expect(toUpdateProductInput({ name: 'Nova', slug: '' }, product)).toEqual({
      name: 'Nova',
      slug: null,
    })
  })

  it('slug igual ao original vira null', () => {
    expect(toUpdateProductInput({ name: 'Nova', slug: 'camiseta-basica' }, product)).toEqual({
      name: 'Nova',
      slug: null,
    })
  })

  it('slug diferente é enviado', () => {
    expect(toUpdateProductInput({ name: 'Nova', slug: 'nova' }, product)).toEqual({
      name: 'Nova',
      slug: 'nova',
    })
  })
})

describe('draftFromProduct e isProductDraftDirty', () => {
  it('preenche com nome e slug do produto', () => {
    expect(draftFromProduct(product)).toEqual({ name: 'Camiseta básica', slug: 'camiseta-basica' })
  })

  it('detecta mudança no nome ou no slug', () => {
    const baseline = draftFromProduct(product)
    expect(isProductDraftDirty(baseline, baseline)).toBe(false)
    expect(isProductDraftDirty({ ...baseline, name: 'Outra' }, baseline)).toBe(true)
    expect(isProductDraftDirty({ ...baseline, slug: 'outra' }, baseline)).toBe(true)
  })
})

describe('productTransitions', () => {
  it('rascunho oferece ativar e arquivar', () => {
    expect(productTransitions('draft')).toEqual(['activate', 'archive'])
  })

  it('ativo oferece arquivar', () => {
    expect(productTransitions('active')).toEqual(['archive'])
  })

  it('arquivado oferece reativar', () => {
    expect(productTransitions('archived')).toEqual(['reactivate'])
  })
})

describe('needsActiveVariantHint', () => {
  it.each(['activate', 'reactivate'] as const)(
    '%s sem variantes ativas pede orientação',
    (transition) => {
      expect(needsActiveVariantHint(product, transition)).toBe(true)
    },
  )

  it('arquivar não pede orientação', () => {
    expect(needsActiveVariantHint(product, 'archive')).toBe(false)
  })

  it('com variante ativa não pede orientação', () => {
    expect(needsActiveVariantHint({ ...product, activeVariantCount: 1 }, 'activate')).toBe(false)
  })
})

describe('productStatusLabel', () => {
  it('traduz cada estado', () => {
    expect(productStatusLabel('draft')).toBe('Rascunho')
    expect(productStatusLabel('active')).toBe('Ativo')
    expect(productStatusLabel('archived')).toBe('Arquivado')
  })
})

describe('isProductId', () => {
  it('aceita UUID em qualquer caixa', () => {
    expect(isProductId('3f0c9a4e-8a52-4f63-9a4d-1f2b3c4d5e6f')).toBe(true)
    expect(isProductId('3F0C9A4E-8A52-4F63-9A4D-1F2B3C4D5E6F')).toBe(true)
  })

  it.each([
    'nao-e-uuid',
    '',
    '3f0c9a4e8a524f639a4d1f2b3c4d5e6f',
    '3f0c9a4e-8a52-4f63-9a4d-1f2b3c4d5e6',
  ])('recusa %j', (id) => {
    expect(isProductId(id)).toBe(false)
  })
})
