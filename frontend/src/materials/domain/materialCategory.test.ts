import { describe, expect, it } from 'vitest'
import { toMaterialCategoryInput, validateMaterialCategoryDraft } from './materialCategory'

describe('materialCategory', () => {
  it('exige nome não vazio', () => {
    expect(validateMaterialCategoryDraft({ name: '' })).toEqual({ name: 'required' })
    expect(validateMaterialCategoryDraft({ name: '   ' })).toEqual({ name: 'required' })
  })

  it('limita o nome a 100 caracteres após remover os espaços das pontas', () => {
    expect(validateMaterialCategoryDraft({ name: 'a'.repeat(101) })).toEqual({ name: 'too_long' })
    expect(validateMaterialCategoryDraft({ name: 'a'.repeat(100) })).toEqual({})
    expect(validateMaterialCategoryDraft({ name: ` ${'a'.repeat(100)} ` })).toEqual({})
  })

  it('remove os espaços das pontas no envio', () => {
    expect(toMaterialCategoryInput({ name: '  Tecidos ' })).toEqual({ name: 'Tecidos' })
  })
})
