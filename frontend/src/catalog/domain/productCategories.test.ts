import { describe, expect, it } from 'vitest'
import type { Category } from './category'
import {
  categoryChoices,
  filterChoices,
  isSelectionDirty,
  selectionFrom,
  toAssignment,
} from './productCategories'

const cat = (id: string, name: string): Category => ({ id, name, slug: id, parentId: null })

const roupas = cat('c1', 'Roupas')
const camisetas = cat('c2', 'Camisetas')
const acessorios = cat('c3', 'Acessórios')
const calcados = cat('c4', 'Calçados')

describe('selectionFrom', () => {
  it('parte dos ids associados', () => {
    expect([...selectionFrom([roupas, camisetas])]).toEqual(['c1', 'c2'])
    expect(selectionFrom([]).size).toBe(0)
  })
})

describe('categoryChoices', () => {
  it('une índice e associadas fora do índice, sem duplicar, ordenando por nome', () => {
    const fora = cat('c9', 'Bolsas')
    expect(categoryChoices([roupas, camisetas, acessorios], [roupas, fora])).toEqual([
      { id: 'c3', name: 'Acessórios' },
      { id: 'c9', name: 'Bolsas' },
      { id: 'c2', name: 'Camisetas' },
      { id: 'c1', name: 'Roupas' },
    ])
  })
})

describe('filterChoices', () => {
  const choices = categoryChoices([roupas, camisetas, acessorios, calcados], [])

  it('texto vazio devolve todas', () => {
    expect(filterChoices(choices, '  ', new Set())).toEqual(choices)
  })

  it('filtra sem diferenciar maiúsculas e acentos', () => {
    expect(filterChoices(choices, 'CALC', new Set()).map((choice) => choice.id)).toEqual(['c4'])
    expect(filterChoices(choices, 'acessorio', new Set()).map((choice) => choice.id)).toEqual([
      'c3',
    ])
  })

  it('mantém as selecionadas sempre visíveis', () => {
    expect(filterChoices(choices, 'roupa', new Set(['c2'])).map((choice) => choice.id)).toEqual([
      'c2',
      'c1',
    ])
  })
})

describe('toAssignment', () => {
  it('ids únicos em ordem estável', () => {
    expect(toAssignment(new Set(['c2', 'c1']))).toEqual(['c2', 'c1'])
  })

  it('seleção vazia remove todas', () => {
    expect(toAssignment(new Set())).toEqual([])
  })
})

describe('isSelectionDirty', () => {
  it('compara os conjuntos sem considerar a ordem', () => {
    expect(isSelectionDirty(new Set(['c1', 'c2']), new Set(['c2', 'c1']))).toBe(false)
    expect(isSelectionDirty(new Set(['c1']), new Set(['c1', 'c2']))).toBe(true)
    expect(isSelectionDirty(new Set(['c1', 'c3']), new Set(['c1', 'c2']))).toBe(true)
    expect(isSelectionDirty(new Set(), new Set())).toBe(false)
  })
})
