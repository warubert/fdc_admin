import { describe, expect, it } from 'vitest'
import {
  formatLoss,
  formatMinutes,
  formatQuantity,
  ITEM_KIND_LABELS,
  referenceLabel,
  shortId,
  VERSION_ORIGIN_LABELS,
  VERSION_STATUS_LABELS,
} from './specificationFormat'

describe('rótulos', () => {
  it('estado, origem e tipo', () => {
    expect(VERSION_STATUS_LABELS).toEqual({
      draft: 'Rascunho',
      approved: 'Aprovada',
      obsolete: 'Obsoleta',
    })
    expect(VERSION_ORIGIN_LABELS).toEqual({ empty: 'Vazia', revision: 'Revisão', copy: 'Cópia' })
    expect(ITEM_KIND_LABELS).toEqual({
      direct_material: 'Material direto',
      packaging: 'Embalagem de fabricação',
    })
  })
})

describe('formatação decimal sem arredondar', () => {
  it('quantidade com símbolo da unidade', () => {
    expect(formatQuantity('1.500000', 'm')).toBe('1,5 m')
    expect(formatQuantity('1234.5', 'kg')).toBe('1.234,5 kg')
    expect(formatQuantity('2', 'unit')).toBe('2 un')
    expect(formatQuantity('0.000001', 'g')).toBe('0,000001 g')
  })

  it('perda', () => {
    expect(formatLoss('5.0000')).toBe('5 %')
    expect(formatLoss('0')).toBe('0 %')
    expect(formatLoss('12.3456')).toBe('12,3456 %')
  })

  it('minutos', () => {
    expect(formatMinutes('12.5')).toBe('12,5 min')
    expect(formatMinutes('0')).toBe('0 min')
    expect(formatMinutes('1234.5')).toBe('1.234,5 min')
  })
})

describe('shortId e referenceLabel', () => {
  const ID = 'a1b2c3d4-0000-4000-8000-000000000000'

  it('shortId usa os 8 primeiros caracteres', () => {
    expect(shortId(ID)).toBe('a1b2c3d4')
  })

  it('referência ativa mostra o texto', () => {
    expect(referenceLabel({ text: 'CORTE — Corte', active: true }, ID)).toBe('CORTE — Corte')
    expect(referenceLabel({ text: 'Tecido azul', active: true }, ID)).toBe('Tecido azul')
  })

  it('referência inativa é indicada', () => {
    expect(referenceLabel({ text: 'Tecido azul', active: false }, ID)).toBe('Tecido azul (inativo)')
  })

  it('referência ausente mostra o identificador abreviado', () => {
    expect(referenceLabel(undefined, ID)).toBe('a1b2c3d4 (não carregado)')
  })
})
