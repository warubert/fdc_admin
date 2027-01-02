import { describe, expect, it } from 'vitest'
import {
  canArchiveVariant,
  canEditVariant,
  draftFromVariant,
  formatVariantOptions,
  hasDraftErrors,
  isColorOption,
  isVariantDraftDirty,
  optionColors,
  optionNameSuggestions,
  toneOf,
  priceSource,
  toVariantInput,
  validateVariantDraft,
  variantStatusLabel,
  type OptionRow,
  type Variant,
  type VariantDraft,
} from './variant'

const row = (rowId: string, name: string, value: string): OptionRow => ({ rowId, name, value })

const variant = (overrides: Partial<Variant> = {}): Variant => ({
  id: 'v1',
  productId: 'p1',
  name: 'Camiseta azul M',
  sku: 'CAM-AZUL-M',
  options: [
    { name: 'Tamanho', value: 'M' },
    { name: 'Cor', value: 'Azul' },
  ],
  status: 'active',
  price: null,
  effectivePrice: '89.90',
  stockQuantity: 0,
  ...overrides,
})

const base = (overrides: Partial<VariantDraft> = {}): VariantDraft => ({
  name: 'Camiseta',
  sku: 'x',
  options: [],
  price: '',
  ...overrides,
})

describe('validateVariantDraft', () => {
  it('SKU vazio ou só espaços é obrigatório', () => {
    expect(validateVariantDraft(base({ sku: '  ' }))).toEqual({
      sku: 'required',
      rows: {},
    })
  })

  it('sem opções e com SKU não há erros', () => {
    const errors = validateVariantDraft(base({ sku: 'cam-unica' }))
    expect(errors).toEqual({ rows: {} })
    expect(hasDraftErrors(errors)).toBe(false)
  })

  it('nome ou valor vazio na linha é obrigatório', () => {
    const errors = validateVariantDraft(
      base({ options: [row('a', ' ', 'M'), row('b', 'Cor', ''), row('c', 'Tecido', 'Algodão')] }),
    )
    expect(errors.rows).toEqual({ a: { name: 'required' }, b: { value: 'required' } })
    expect(hasDraftErrors(errors)).toBe(true)
  })

  it('nomes iguais após trim e sem maiúsculas marcam todas as linhas repetidas', () => {
    const errors = validateVariantDraft(
      base({
        options: [row('a', 'Cor', 'Azul'), row('b', 'Tamanho', 'M'), row('c', ' cor ', 'Verde')],
      }),
    )
    expect(errors.rows).toEqual({ a: { name: 'duplicate' }, c: { name: 'duplicate' } })
  })

  it('compara nomes com acentuação sem maiúsculas', () => {
    const errors = validateVariantDraft(
      base({ options: [row('a', 'COMPRIMENTO', '1'), row('b', 'comprimento', '2')] }),
    )
    expect(errors.rows).toEqual({ a: { name: 'duplicate' }, b: { name: 'duplicate' } })
  })

  it('nome é obrigatório e tem até 200 caracteres depois de aparado', () => {
    expect(validateVariantDraft(base({ name: '  ' }))).toEqual({ name: 'required', rows: {} })
    expect(validateVariantDraft(base({ name: ` ${'a'.repeat(200)} ` }))).toEqual({ rows: {} })
    expect(validateVariantDraft(base({ name: 'a'.repeat(201) }))).toEqual({
      name: 'too_long',
      rows: {},
    })
  })

  it('preço próprio é opcional, mas precisa ser válido', () => {
    expect(validateVariantDraft(base({ price: '99,90' }))).toEqual({ rows: {} })
    expect(validateVariantDraft(base({ price: '-1' }))).toEqual({ price: 'negative', rows: {} })
  })

  it('hasDraftErrors considera SKU, nome e preço', () => {
    expect(hasDraftErrors({ sku: 'required', rows: {} })).toBe(true)
    expect(hasDraftErrors({ name: 'required', rows: {} })).toBe(true)
    expect(hasDraftErrors({ price: 'invalid', rows: {} })).toBe(true)
  })
})

describe('toVariantInput', () => {
  it('envia todas as linhas, na ordem, sem rowId e sem trim', () => {
    const draft = base({
      name: ' Azul M ',
      sku: ' cam-azul-m ',
      options: [row('a', ' Tamanho', 'M '), row('b', 'Cor', 'Azul')],
      price: '99,9',
    })
    expect(toVariantInput(draft)).toEqual({
      name: ' Azul M ',
      sku: ' cam-azul-m ',
      price: '99.9',
      options: [
        { name: ' Tamanho', value: 'M ' },
        { name: 'Cor', value: 'Azul' },
      ],
    })
  })

  it('sem linhas envia lista vazia', () => {
    expect(toVariantInput(base())).toEqual({
      name: 'Camiseta',
      sku: 'x',
      options: [],
      price: null,
    })
  })
})

describe('draftFromVariant e isVariantDraftDirty', () => {
  it('cria uma linha por opção, com ids novos', () => {
    let next = 0
    const draft = draftFromVariant(variant(), () => `r${++next}`)
    expect(draft).toEqual({
      name: 'Camiseta azul M',
      sku: 'CAM-AZUL-M',
      options: [row('r1', 'Tamanho', 'M'), row('r2', 'Cor', 'Azul')],
      price: '',
    })
    expect(draftFromVariant(variant({ price: '99.90' }), () => 'r').price).toBe('99,90')
  })

  it('variante sem opções gera zero linhas', () => {
    expect(draftFromVariant(variant({ options: [] }), () => 'r').options).toEqual([])
  })

  it('compara nome, SKU, preço e linhas (nome, valor e ordem), ignorando rowId', () => {
    const baseline = base({ sku: 'A', options: [row('a', 'Cor', 'Azul')] })
    expect(isVariantDraftDirty({ ...baseline, options: [row('z', 'Cor', 'Azul')] }, baseline)).toBe(
      false,
    )
    expect(isVariantDraftDirty({ ...baseline, sku: 'B' }, baseline)).toBe(true)
    expect(isVariantDraftDirty({ ...baseline, name: 'Outra' }, baseline)).toBe(true)
    expect(isVariantDraftDirty({ ...baseline, price: '1' }, baseline)).toBe(true)
    expect(
      isVariantDraftDirty({ ...baseline, options: [row('a', 'Cor', 'Verde')] }, baseline),
    ).toBe(true)
    expect(isVariantDraftDirty({ ...baseline, options: [] }, baseline)).toBe(true)
  })
})

describe('optionNameSuggestions', () => {
  it('nomes distintos sem maiúsculas, primeira grafia, ordem pt-BR', () => {
    const variants = [
      variant({ options: [{ name: 'Tamanho', value: 'M' }] }),
      variant({
        options: [
          { name: 'cor', value: 'Azul' },
          { name: 'TAMANHO', value: 'G' },
        ],
      }),
      variant({ options: [{ name: 'Ápice', value: '1' }] }),
      variant({ options: [] }),
    ]
    expect(optionNameSuggestions(variants)).toEqual(['Ápice', 'cor', 'Tamanho'])
  })
})

describe('canEditVariant e canArchiveVariant', () => {
  it('só variantes ativas', () => {
    expect(canEditVariant(variant())).toBe(true)
    expect(canArchiveVariant(variant())).toBe(true)
    expect(canEditVariant(variant({ status: 'archived' }))).toBe(false)
    expect(canArchiveVariant(variant({ status: 'archived' }))).toBe(false)
  })
})

describe('priceSource', () => {
  it('indica se o preço de venda é próprio, do produto ou inexistente', () => {
    expect(priceSource(variant({ price: '99.90', effectivePrice: '99.90' }))).toBe('own')
    expect(priceSource(variant({ price: null, effectivePrice: '89.90' }))).toBe('product')
    expect(priceSource(variant({ price: null, effectivePrice: null }))).toBe('none')
  })
})

describe('formatVariantOptions e variantStatusLabel', () => {
  it('junta "Nome: valor" com ponto médio, na ordem do servidor', () => {
    expect(formatVariantOptions(variant().options)).toBe('Tamanho: M · Cor: Azul')
    expect(formatVariantOptions([])).toBe('')
  })

  it('traduz o estado da variante', () => {
    expect(variantStatusLabel('active')).toBe('Ativa')
    expect(variantStatusLabel('archived')).toBe('Arquivada')
  })
})

describe('tom da cor (ADR-040)', () => {
  const blue = variant({
    options: [
      { name: 'Tamanho', value: 'M' },
      { name: 'Cor', value: 'Azul', color: '#1f3a5f' },
    ],
  })

  it('só opções chamadas "Cor" recebem tom', () => {
    for (const name of ['Cor', ' cor ', 'CORES', 'Cor da fita'])
      expect(isColorOption(name)).toBe(true)
    for (const name of ['', 'Tamanho', 'Corte', 'Decoração'])
      expect(isColorOption(name)).toBe(false)
  })

  it('a linha mostra o tom que o produto já tem para o mesmo valor', () => {
    const known = optionColors([variant(), blue])
    expect(toneOf(row('a', ' COR', 'azul '), known)).toBe('#1f3a5f')
    expect(toneOf(row('a', 'Cor', 'Verde'), known)).toBeNull()
    expect(toneOf({ ...row('a', 'Cor', 'Azul'), color: '#000000' }, known)).toBe('#000000')
    expect(toneOf({ ...row('a', 'Cor', 'Azul'), color: null }, known)).toBeNull()
  })

  it('só envia o tom que a pessoa trocou ou apagou', () => {
    const input = toVariantInput(
      base({
        options: [
          row('a', 'Cor', 'Azul'),
          { ...row('b', 'Cor da fita', 'Preta'), color: '#000000' },
          { ...row('c', 'Cor do fecho', 'Dourado'), color: null },
          { ...row('d', 'Tamanho', 'M'), color: '#ffffff' },
        ],
      }),
    )
    expect(input.options).toStrictEqual([
      { name: 'Cor', value: 'Azul' },
      { name: 'Cor da fita', value: 'Preta', color: '#000000' },
      { name: 'Cor do fecho', value: 'Dourado', color: null },
      { name: 'Tamanho', value: 'M' },
    ])
  })

  it('abrir a edição não altera o tom; escolher um é alteração', () => {
    let id = 0
    const draft = draftFromVariant(blue, () => `r${++id}`)
    expect(draft.options[1].color).toBeUndefined()
    const changed = {
      ...draft,
      options: draft.options.map((item) =>
        item.name === 'Cor' ? { ...item, color: '#000000' } : item,
      ),
    }
    expect(isVariantDraftDirty(draft, draft)).toBe(false)
    expect(isVariantDraftDirty(changed, draft)).toBe(true)
  })
})
