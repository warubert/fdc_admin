import { describe, expect, it } from 'vitest'
import {
  EMPTY_PACKAGE_DRAFT,
  formatPackage,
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
  type ProductDraft,
} from './product'

const product: Product = {
  id: 'p1',
  name: 'Camiseta básica',
  slug: 'camiseta-basica',
  description: 'Algodão orgânico.',
  price: '89.90',
  status: 'draft',
  activeVariantCount: 0,
  photo: null,
  requiresHeight: false,
  package: { weightGrams: 300, heightCm: 4, widthCm: 25, lengthCm: 30 },
}

const draft = (overrides: Partial<ProductDraft> = {}): ProductDraft => ({
  name: 'Camiseta',
  slug: '',
  description: '',
  price: '',
  requiresHeight: true,
  package: EMPTY_PACKAGE_DRAFT,
  ...overrides,
})

describe('validateProductDraft', () => {
  it.each(['', '   ', '\t'])('nome %j é obrigatório', (name) => {
    expect(validateProductDraft(draft({ name }))).toEqual({ name: 'required' })
  })

  it('aceita nome com conteúdo, slug, descrição e preço em branco', () => {
    expect(validateProductDraft(draft({ name: ' Camiseta ' }))).toEqual({})
  })

  it('descrição até 2000 caracteres depois de aparada', () => {
    expect(validateProductDraft(draft({ description: ` ${'a'.repeat(2000)} ` }))).toEqual({})
    expect(validateProductDraft(draft({ description: 'a'.repeat(2001) }))).toEqual({
      description: 'too_long',
    })
  })

  it.each([
    ['-1', 'negative'],
    ['10,999', 'too_many_decimals'],
    ['abc', 'invalid'],
  ])('preço %j é recusado com %s', (price, error) => {
    expect(validateProductDraft(draft({ price }))).toEqual({ price: error })
  })

  it('preço no formato brasileiro é aceito', () => {
    expect(validateProductDraft(draft({ price: '1.234,56' }))).toEqual({})
  })
})

describe('peso e medidas', () => {
  const full = { weightGrams: '300', heightCm: '4', widthCm: '25', lengthCm: '30' }

  it('os quatro ou nenhum', () => {
    expect(validateProductDraft(draft({ package: full }))).toEqual({})
    expect(validateProductDraft(draft({ package: { ...full, widthCm: ' ' } }))).toEqual({
      package: { widthCm: 'required' },
    })
  })

  it.each([
    ['weightGrams', '0', 'out_of_range'],
    ['weightGrams', '1', undefined],
    ['weightGrams', '30000', undefined],
    ['weightGrams', '30001', 'out_of_range'],
    ['heightCm', '-1', 'out_of_range'],
    ['widthCm', '200', undefined],
    ['lengthCm', '201', 'out_of_range'],
    ['lengthCm', '1,5', 'not_integer'],
    ['lengthCm', '1e2', 'not_integer'],
  ])('%s = %j → %s', (field, text, error) => {
    expect(validateProductDraft(draft({ package: { ...full, [field]: text } }))).toEqual(
      error ? { package: { [field]: error } } : {},
    )
  })

  it('converte para números e apaga quando os quatro ficam em branco', () => {
    expect(toCreateProductInput(draft({ package: full })).package).toEqual(product.package)
    expect(
      toUpdateProductInput({ ...draftFromProduct(product), package: EMPTY_PACKAGE_DRAFT }, product)
        .package,
    ).toBeNull()
  })

  it('texto de leitura', () => {
    expect(formatPackage(product.package!)).toBe('300 g, 4 × 25 × 30 cm')
  })
})

describe('toCreateProductInput', () => {
  it('slug, descrição e preço em branco viram null', () => {
    expect(toCreateProductInput(draft({ slug: '  ', description: ' ', price: ' ' }))).toEqual({
      name: 'Camiseta',
      slug: null,
      description: null,
      price: null,
      requiresHeight: true,
      package: null,
    })
  })

  it('envia a opção de pedir a altura como está no rascunho', () => {
    expect(toCreateProductInput(draft({ requiresHeight: false })).requiresHeight).toBe(false)
  })

  it('envia nome, slug e descrição como digitados e o preço no formato do contrato', () => {
    expect(
      toCreateProductInput(
        draft({ name: ' Camiseta ', slug: 'cam', description: ' Macia ', price: '89,9' }),
      ),
    ).toEqual({
      name: ' Camiseta ',
      slug: 'cam',
      description: ' Macia ',
      price: '89.9',
      requiresHeight: true,
      package: null,
    })
  })
})

describe('toUpdateProductInput', () => {
  it('slug em branco ou igual ao original vira null (o servidor mantém o atual)', () => {
    expect(toUpdateProductInput(draft({ slug: '' }), product).slug).toBeNull()
    expect(toUpdateProductInput(draft({ slug: 'camiseta-basica' }), product).slug).toBeNull()
  })

  it('slug diferente é enviado', () => {
    expect(toUpdateProductInput(draft({ slug: 'nova' }), product).slug).toBe('nova')
  })

  it('substitui tudo: descrição e preço sempre vão, em branco como null', () => {
    expect(toUpdateProductInput(draftFromProduct(product), product)).toEqual({
      name: 'Camiseta básica',
      slug: null,
      description: 'Algodão orgânico.',
      price: '89.90',
      requiresHeight: false,
      package: { weightGrams: 300, heightCm: 4, widthCm: 25, lengthCm: 30 },
    })
    expect(toUpdateProductInput(draft({ name: 'Nova' }), product)).toEqual({
      name: 'Nova',
      slug: null,
      description: null,
      price: null,
      requiresHeight: true,
      package: null,
    })
  })
})

describe('draftFromProduct e isProductDraftDirty', () => {
  it('preenche com os dados do produto e o preço no formato brasileiro', () => {
    expect(draftFromProduct(product)).toEqual({
      name: 'Camiseta básica',
      slug: 'camiseta-basica',
      description: 'Algodão orgânico.',
      price: '89,90',
      requiresHeight: false,
      package: { weightGrams: '300', heightCm: '4', widthCm: '25', lengthCm: '30' },
    })
  })

  it('sem descrição nem preço, os campos ficam vazios', () => {
    expect(draftFromProduct({ ...product, description: null, price: null })).toMatchObject({
      description: '',
      price: '',
    })
  })

  it('detecta mudança em qualquer campo', () => {
    const baseline = draftFromProduct(product)
    expect(isProductDraftDirty(baseline, baseline)).toBe(false)
    expect(isProductDraftDirty({ ...baseline, name: 'Outra' }, baseline)).toBe(true)
    expect(isProductDraftDirty({ ...baseline, slug: 'outra' }, baseline)).toBe(true)
    expect(isProductDraftDirty({ ...baseline, description: 'x' }, baseline)).toBe(true)
    expect(isProductDraftDirty({ ...baseline, price: '1' }, baseline)).toBe(true)
    expect(isProductDraftDirty({ ...baseline, requiresHeight: true }, baseline)).toBe(true)
    const heavier = { ...baseline.package, weightGrams: '301' }
    expect(isProductDraftDirty({ ...baseline, package: heavier }, baseline)).toBe(true)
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
