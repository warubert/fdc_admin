import { describe, expect, it } from 'vitest'
import {
  draftFromCategory,
  isDraftDirty,
  isUncertain,
  toCreateInput,
  toUpdateInput,
  validateCategoryDraft,
  type CatalogError,
  type Category,
  type CategoryDraft,
} from './category'

const roupas: Category = { id: 'c1', name: 'Roupas', slug: 'roupas', parentId: null }
const camisetas: Category = { id: 'c2', name: 'Camisetas', slug: 'camisetas', parentId: 'c1' }

const draft = (overrides: Partial<CategoryDraft> = {}): CategoryDraft => ({
  name: 'Roupas',
  slug: '',
  parentId: null,
  ...overrides,
})

describe('validateCategoryDraft', () => {
  it('exige nome', () => {
    expect(validateCategoryDraft(draft({ name: '' }))).toEqual({ name: 'required' })
    expect(validateCategoryDraft(draft({ name: '   ' }))).toEqual({ name: 'required' })
  })

  it('aceita nome preenchido sem exigir slug nem pai', () => {
    expect(validateCategoryDraft(draft())).toEqual({})
  })
})

describe('toCreateInput', () => {
  it('envia slug em branco como nulo para o servidor gerar', () => {
    expect(toCreateInput(draft({ slug: '  ' }))).toEqual({
      name: 'Roupas',
      slug: null,
      parentId: null,
    })
  })

  it('envia slug e pai informados', () => {
    expect(toCreateInput(draft({ name: 'Camisetas', slug: 'camisas', parentId: 'c1' }))).toEqual({
      name: 'Camisetas',
      slug: 'camisas',
      parentId: 'c1',
    })
  })
})

describe('toUpdateInput', () => {
  it('sempre envia o pai pretendido, inclusive nulo', () => {
    expect(toUpdateInput(draftFromCategory(camisetas), camisetas).parentId).toBe('c1')
    const semPai = { ...draftFromCategory(camisetas), parentId: null }
    const input = toUpdateInput(semPai, camisetas)
    expect(input).toHaveProperty('parentId', null)
  })

  it('slug igual ao original ou em branco vira nulo (servidor mantém o atual)', () => {
    expect(toUpdateInput(draftFromCategory(camisetas), camisetas).slug).toBeNull()
    expect(toUpdateInput({ ...draftFromCategory(camisetas), slug: '' }, camisetas).slug).toBeNull()
  })

  it('envia o slug alterado', () => {
    const input = toUpdateInput({ ...draftFromCategory(camisetas), slug: 'tees' }, camisetas)
    expect(input).toEqual({ name: 'Camisetas', slug: 'tees', parentId: 'c1' })
  })
})

describe('draftFromCategory e isDraftDirty', () => {
  it('preenche o rascunho com os valores atuais', () => {
    expect(draftFromCategory(roupas)).toEqual({ name: 'Roupas', slug: 'roupas', parentId: null })
  })

  it('detecta alterações em qualquer campo', () => {
    const base = draftFromCategory(camisetas)
    expect(isDraftDirty(base, base)).toBe(false)
    expect(isDraftDirty({ ...base, name: 'Outra' }, base)).toBe(true)
    expect(isDraftDirty({ ...base, slug: 'x' }, base)).toBe(true)
    expect(isDraftDirty({ ...base, parentId: null }, base)).toBe(true)
  })
})

describe('isUncertain', () => {
  it('só falta de resposta e status inesperado deixam o resultado incerto', () => {
    expect(isUncertain({ kind: 'network' })).toBe(true)
    expect(isUncertain({ kind: 'unexpected' })).toBe(true)
    for (const kind of [
      'unauthorized',
      'forbidden',
      'not_found',
      'conflict',
      'validation',
      'unavailable',
    ] as const) {
      expect(isUncertain({ kind })).toBe(false)
    }
  })
})

describe('CatalogError.reason', () => {
  it.each(['duplicate_sku', 'duplicate_variant_combination'] as const)(
    'conflito com reason %s continua definitivo',
    (reason) => {
      const error: CatalogError = { kind: 'conflict', reason }
      expect(error.reason).toBe(reason)
      expect(isUncertain(error)).toBe(false)
    },
  )
})
