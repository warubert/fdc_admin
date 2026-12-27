import { describe, expect, it } from 'vitest'
import {
  draftFromMaterial,
  isMaterialDraftDirty,
  isMaterialId,
  nextStatus,
  toMaterialCreateInput,
  toMaterialUpdateInput,
  validateMaterialDraft,
  type Material,
  type MaterialDraft,
} from './material'

const material: Material = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Tecido algodão',
  categoryId: 'c-1',
  categoryName: 'Tecidos',
  unitCost: null,
  unitCostUpdatedAt: null,
  baseUnit: 'm',
  status: 'active',
  photo: null,
}

const draft = (patch: Partial<MaterialDraft> = {}): MaterialDraft => ({
  name: 'Tecido',
  categoryId: 'c-1',
  baseUnit: 'm',
  ...patch,
})

describe('validateMaterialDraft', () => {
  it('na criação exige nome, categoria e unidade-base', () => {
    expect(
      validateMaterialDraft({ name: ' ', categoryId: null, baseUnit: null }, 'create'),
    ).toEqual({
      name: 'required',
      categoryId: 'required',
      baseUnit: 'required',
    })
    expect(validateMaterialDraft(draft(), 'create')).toEqual({})
  })

  it('limita o nome a 200 caracteres', () => {
    expect(validateMaterialDraft(draft({ name: 'a'.repeat(201) }), 'create')).toEqual({
      name: 'too_long',
    })
    expect(validateMaterialDraft(draft({ name: 'a'.repeat(200) }), 'create')).toEqual({})
  })

  it('na edição ignora a unidade-base', () => {
    expect(validateMaterialDraft(draft({ baseUnit: null }), 'edit')).toEqual({})
    expect(validateMaterialDraft(draft({ categoryId: null }), 'edit')).toEqual({
      categoryId: 'required',
    })
  })
})

describe('entradas', () => {
  it('monta a criação com nome sem espaços nas pontas', () => {
    expect(toMaterialCreateInput(draft({ name: ' Tecido ' }))).toEqual({
      name: 'Tecido',
      categoryId: 'c-1',
      baseUnit: 'm',
    })
    expect(toMaterialCreateInput(draft({ baseUnit: null }))).toBeNull()
  })

  it('monta a edição sem unidade-base', () => {
    const input = toMaterialUpdateInput(draft())
    expect(input).toEqual({ name: 'Tecido', categoryId: 'c-1' })
    expect(input && 'baseUnit' in input).toBe(false)
    expect(toMaterialUpdateInput(draft({ categoryId: null }))).toBeNull()
  })
})

describe('rascunho', () => {
  it('parte do material e detecta alterações', () => {
    const base = draftFromMaterial(material)
    expect(base).toEqual({ name: 'Tecido algodão', categoryId: 'c-1', baseUnit: 'm' })
    expect(isMaterialDraftDirty(base, base)).toBe(false)
    expect(isMaterialDraftDirty({ ...base, name: 'x' }, base)).toBe(true)
    expect(isMaterialDraftDirty({ ...base, categoryId: 'c-2' }, base)).toBe(true)
    expect(isMaterialDraftDirty({ ...base, baseUnit: 'g' }, base)).toBe(true)
  })
})

describe('identificador e estado', () => {
  it('só aceita UUID', () => {
    expect(isMaterialId(material.id)).toBe(true)
    expect(isMaterialId('abc')).toBe(false)
    expect(isMaterialId('')).toBe(false)
  })

  it('alterna o estado', () => {
    expect(nextStatus('active')).toBe('inactive')
    expect(nextStatus('inactive')).toBe('active')
  })
})
