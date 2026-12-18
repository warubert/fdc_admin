import { describe, expect, it } from 'vitest'
import {
  canArchiveVariant,
  canEditVariant,
  draftFromVariant,
  formatVariantOptions,
  hasDraftErrors,
  isVariantDraftDirty,
  optionNameSuggestions,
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
  sku: 'CAM-AZUL-M',
  options: [
    { name: 'Tamanho', value: 'M' },
    { name: 'Cor', value: 'Azul' },
  ],
  status: 'active',
  ...overrides,
})

describe('validateVariantDraft', () => {
  it('SKU vazio ou só espaços é obrigatório', () => {
    expect(validateVariantDraft({ sku: '  ', options: [] })).toEqual({
      sku: 'required',
      rows: {},
    })
  })

  it('sem opções e com SKU não há erros', () => {
    const errors = validateVariantDraft({ sku: 'cam-unica', options: [] })
    expect(errors).toEqual({ rows: {} })
    expect(hasDraftErrors(errors)).toBe(false)
  })

  it('nome ou valor vazio na linha é obrigatório', () => {
    const errors = validateVariantDraft({
      sku: 'x',
      options: [row('a', ' ', 'M'), row('b', 'Cor', ''), row('c', 'Tecido', 'Algodão')],
    })
    expect(errors.rows).toEqual({ a: { name: 'required' }, b: { value: 'required' } })
    expect(hasDraftErrors(errors)).toBe(true)
  })

  it('nomes iguais após trim e sem maiúsculas marcam todas as linhas repetidas', () => {
    const errors = validateVariantDraft({
      sku: 'x',
      options: [row('a', 'Cor', 'Azul'), row('b', 'Tamanho', 'M'), row('c', ' cor ', 'Verde')],
    })
    expect(errors.rows).toEqual({ a: { name: 'duplicate' }, c: { name: 'duplicate' } })
  })

  it('compara nomes com acentuação sem maiúsculas', () => {
    const errors = validateVariantDraft({
      sku: 'x',
      options: [row('a', 'COMPRIMENTO', '1'), row('b', 'comprimento', '2')],
    })
    expect(errors.rows).toEqual({ a: { name: 'duplicate' }, b: { name: 'duplicate' } })
  })

  it('hasDraftErrors considera o SKU', () => {
    expect(hasDraftErrors({ sku: 'required', rows: {} })).toBe(true)
  })
})

describe('toVariantInput', () => {
  it('envia todas as linhas, na ordem, sem rowId e sem trim', () => {
    const draft: VariantDraft = {
      sku: ' cam-azul-m ',
      options: [row('a', ' Tamanho', 'M '), row('b', 'Cor', 'Azul')],
    }
    expect(toVariantInput(draft)).toEqual({
      sku: ' cam-azul-m ',
      options: [
        { name: ' Tamanho', value: 'M ' },
        { name: 'Cor', value: 'Azul' },
      ],
    })
  })

  it('sem linhas envia lista vazia', () => {
    expect(toVariantInput({ sku: 'x', options: [] })).toEqual({ sku: 'x', options: [] })
  })
})

describe('draftFromVariant e isVariantDraftDirty', () => {
  it('cria uma linha por opção, com ids novos', () => {
    let next = 0
    const draft = draftFromVariant(variant(), () => `r${++next}`)
    expect(draft).toEqual({
      sku: 'CAM-AZUL-M',
      options: [row('r1', 'Tamanho', 'M'), row('r2', 'Cor', 'Azul')],
    })
  })

  it('variante sem opções gera zero linhas', () => {
    expect(draftFromVariant(variant({ options: [] }), () => 'r').options).toEqual([])
  })

  it('compara SKU e linhas (nome, valor e ordem), ignorando rowId', () => {
    const baseline: VariantDraft = { sku: 'A', options: [row('a', 'Cor', 'Azul')] }
    expect(isVariantDraftDirty({ sku: 'A', options: [row('z', 'Cor', 'Azul')] }, baseline)).toBe(
      false,
    )
    expect(isVariantDraftDirty({ ...baseline, sku: 'B' }, baseline)).toBe(true)
    expect(isVariantDraftDirty({ sku: 'A', options: [row('a', 'Cor', 'Verde')] }, baseline)).toBe(
      true,
    )
    expect(isVariantDraftDirty({ sku: 'A', options: [] }, baseline)).toBe(true)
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
