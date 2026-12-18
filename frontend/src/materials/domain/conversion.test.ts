import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  compatibleUnits,
  describeConversion,
  formatDecimalText,
  isFactorText,
  conversionRows,
  isRemovable,
  sortConversions,
  type Conversion,
} from './conversion'
import type { Unit } from './unit'

const conversion = (
  unitCode: Conversion['unitCode'],
  factorToBase: string,
  baseUnit = 'm',
): Conversion => ({
  unitCode,
  baseUnit: baseUnit as Conversion['baseUnit'],
  factorToBase,
})

const UNITS: Unit[] = [
  { code: 'unit', dimension: 'count' },
  { code: 'g', dimension: 'mass' },
  { code: 'kg', dimension: 'mass' },
  { code: 'cm', dimension: 'length' },
  { code: 'm', dimension: 'length' },
  { code: 'ml', dimension: 'volume' },
  { code: 'l', dimension: 'volume' },
]

describe('isFactorText', () => {
  it('aceita só decimal exato com ponto', () => {
    for (const ok of ['1', '0.01', '1000', '0.010000']) expect(isFactorText(ok)).toBe(true)
    for (const bad of ['', '1,5', '-1', '1e3', '.5', '1.', ' 1', 1, null]) {
      expect(isFactorText(bad)).toBe(false)
    }
  })
})

describe('formatDecimalText', () => {
  it.each([
    ['1000', '1.000'],
    ['0.01', '0,01'],
    ['0.010000', '0,01'],
    ['1.000000', '1'],
    ['1', '1'],
    ['0', '0'],
    ['1234567.123456', '1.234.567,123456'],
    ['12345678901234567890', '12.345.678.901.234.567.890'],
    ['0.001', '0,001'],
    ['100', '100'],
    ['12345.5', '12.345,5'],
  ])('%s → %s', (input, expected) => {
    expect(formatDecimalText(input)).toBe(expected)
  })

  it('não perde precisão com 20 dígitos', () => {
    expect(formatDecimalText('0.12345678901234567890')).toBe('0,1234567890123456789')
  })
})

describe('describeConversion', () => {
  it('descreve o fator exato', () => {
    expect(describeConversion(conversion('cm', '0.010000'))).toBe('1 cm = 0,01 m')
    expect(describeConversion(conversion('kg', '1000', 'g'))).toBe('1 kg = 1.000 g')
    expect(describeConversion(conversion('m', '1'))).toBe('1 m = 1 m')
  })
})

describe('sortConversions', () => {
  it('coloca a unidade-base primeiro e segue a ordem do catálogo', () => {
    const sorted = sortConversions(
      [conversion('l', '1000', 'ml'), conversion('ml', '1', 'ml')],
      'ml',
    )
    expect(sorted.map((item) => item.unitCode)).toEqual(['ml', 'l'])
    const mixed = sortConversions([conversion('m', '1'), conversion('cm', '0.01')], 'm')
    expect(mixed.map((item) => item.unitCode)).toEqual(['m', 'cm'])
  })
})

describe('conversionRows', () => {
  it('acrescenta a unidade-base com fator 1 quando o servidor não a lista', () => {
    // O backend devolve só as conversões habilitadas, sem a base (consulta com NOT is_base).
    const rows = conversionRows([conversion('cm', '0.010000')], 'm')
    expect(rows).toEqual([conversion('m', '1'), conversion('cm', '0.010000')])
  })

  it('não duplica a base quando o servidor a inclui', () => {
    const rows = conversionRows([conversion('cm', '0.01'), conversion('m', '1.000000')], 'm')
    expect(rows.map((item) => item.unitCode)).toEqual(['m', 'cm'])
    expect(rows[0].factorToBase).toBe('1.000000')
  })

  it('material sem conversões mostra só a base', () => {
    expect(conversionRows([], 'unit')).toEqual([conversion('unit', '1', 'unit')])
  })
})

describe('compatibleUnits', () => {
  it('lista as da mesma dimensão ainda não habilitadas, nunca a base', () => {
    const enabled = [conversion('m', '1')]
    expect(compatibleUnits(UNITS, 'm', enabled).map((unit) => unit.code)).toEqual(['cm'])
    expect(compatibleUnits(UNITS, 'm', [...enabled, conversion('cm', '0.01')])).toEqual([])
  })

  it('unidade sem compatíveis devolve vazio', () => {
    expect(compatibleUnits(UNITS, 'unit', [conversion('unit', '1', 'unit')])).toEqual([])
  })

  it('base desconhecida devolve vazio', () => {
    expect(compatibleUnits([], 'm', [])).toEqual([])
  })
})

describe('isRemovable', () => {
  it('a unidade-base não é removível', () => {
    expect(isRemovable(conversion('m', '1'), 'm')).toBe(false)
    expect(isRemovable(conversion('cm', '0.01'), 'm')).toBe(true)
  })
})

describe('Princípio V', () => {
  it('o módulo não usa conversão numérica', () => {
    const source = readFileSync(new URL('./conversion.ts', import.meta.url), 'utf8')
    for (const forbidden of ['Number(', 'parseFloat', 'parseInt', 'toFixed', 'Intl.NumberFormat']) {
      expect(source.includes(forbidden)).toBe(false)
    }
  })
})
