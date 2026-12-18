import { describe, expect, it } from 'vitest'
import {
  DIMENSION_LABELS,
  isUnitCode,
  UNIT_LABELS,
  UNIT_SYMBOLS,
  unitsByDimension,
  type Unit,
} from './unit'

describe('unit', () => {
  it('reconhece os sete códigos e recusa outros', () => {
    for (const code of ['unit', 'g', 'kg', 'cm', 'm', 'ml', 'l'])
      expect(isUnitCode(code)).toBe(true)
    for (const code of ['mm', '', 'KG', 3, null, undefined]) expect(isUnitCode(code)).toBe(false)
  })

  it('tem rótulos e símbolos em português', () => {
    expect(UNIT_LABELS.m).toBe('Metro (m)')
    expect(UNIT_LABELS.unit).toBe('Unidade (un)')
    expect(UNIT_SYMBOLS.unit).toBe('un')
    expect(UNIT_SYMBOLS.kg).toBe('kg')
    expect(DIMENSION_LABELS.mass).toBe('Massa')
    expect(DIMENSION_LABELS.count).toBe('Contagem')
  })

  it('agrupa por dimensão na ordem count, mass, length, volume e omite as vazias', () => {
    const units: Unit[] = [
      { code: 'ml', dimension: 'volume' },
      { code: 'm', dimension: 'length' },
      { code: 'g', dimension: 'mass' },
      { code: 'unit', dimension: 'count' },
      { code: 'kg', dimension: 'mass' },
    ]
    const groups = unitsByDimension(units)
    expect(groups.map((group) => group.dimension)).toEqual(['count', 'mass', 'length', 'volume'])
    expect(groups[1].units.map((unit) => unit.code)).toEqual(['g', 'kg'])
    expect(unitsByDimension([{ code: 'm', dimension: 'length' }]).map((g) => g.dimension)).toEqual([
      'length',
    ])
  })
})
