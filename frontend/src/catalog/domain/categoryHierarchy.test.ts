import { describe, expect, it } from 'vitest'
import type { Category } from './category'
import { descendantIds, filterParentOptions, parentLabel, parentOptions } from './categoryHierarchy'

const cat = (id: string, name: string, parentId: string | null = null): Category => ({
  id,
  name,
  slug: id,
  parentId,
})

// Roupas > Camisetas > Básicas; Acessórios; Óculos > Solares
const categories: Category[] = [
  cat('roupas', 'Roupas'),
  cat('camisetas', 'Camisetas', 'roupas'),
  cat('basicas', 'Básicas', 'camisetas'),
  cat('acessorios', 'Acessórios'),
  cat('oculos', 'Óculos'),
  cat('solares', 'Solares', 'oculos'),
]

describe('descendantIds', () => {
  it('reúne filhos de forma transitiva', () => {
    expect([...descendantIds(categories, 'roupas')].sort()).toEqual(['basicas', 'camisetas'])
    expect([...descendantIds(categories, 'basicas')]).toEqual([])
  })

  it('não entra em laço com ciclos já existentes nos dados', () => {
    const cyclic = [cat('a', 'A', 'b'), cat('b', 'B', 'a')]
    expect([...descendantIds(cyclic, 'a')].sort()).toEqual(['a', 'b'])
  })
})

describe('parentOptions', () => {
  it('lista todas as categorias ordenadas por nome em pt-BR', () => {
    expect(parentOptions(categories).map((option) => option.name)).toEqual([
      'Acessórios',
      'Básicas',
      'Camisetas',
      'Óculos',
      'Roupas',
      'Solares',
    ])
  })

  it('na edição, exclui a própria categoria e as descendentes', () => {
    const ids = parentOptions(categories, { editingId: 'roupas' }).map((option) => option.id)
    expect(ids).not.toContain('roupas')
    expect(ids).not.toContain('camisetas')
    expect(ids).not.toContain('basicas')
    expect(ids).toContain('acessorios')
  })

  it('inclui o pai atual mesmo fora do índice, sem nome', () => {
    const options = parentOptions(categories, { editingId: 'x', currentParentId: 'fora' })
    expect(options).toContainEqual({ id: 'fora', name: null })
  })

  it('não duplica o pai atual quando ele está no índice', () => {
    const options = parentOptions(categories, { currentParentId: 'roupas' })
    expect(options.filter((option) => option.id === 'roupas')).toHaveLength(1)
  })
})

describe('filterParentOptions', () => {
  const options = parentOptions(categories)

  it('filtra ignorando maiúsculas e acentos', () => {
    expect(filterParentOptions(options, 'OCULOS', null).map((o) => o.id)).toEqual(['oculos'])
    expect(filterParentOptions(options, 'bás', null).map((o) => o.id)).toEqual(['basicas'])
    expect(filterParentOptions(options, 'as', null).map((o) => o.id)).toEqual([
      'basicas',
      'camisetas',
      'roupas',
    ])
  })

  it('texto vazio devolve todas as opções', () => {
    expect(filterParentOptions(options, '  ', null)).toEqual(options)
  })

  it('mantém a opção selecionada mesmo sem corresponder ao filtro', () => {
    expect(filterParentOptions(options, 'solar', 'roupas').map((o) => o.id)).toEqual([
      'roupas',
      'solares',
    ])
  })
})

describe('parentLabel', () => {
  const index = new Map(categories.map((category) => [category.id, category]))

  it('distingue sem pai, pai conhecido e pai não identificado', () => {
    expect(parentLabel(index, null)).toEqual({ kind: 'none' })
    expect(parentLabel(index, 'roupas')).toEqual({ kind: 'named', name: 'Roupas' })
    expect(parentLabel(index, 'sumiu')).toEqual({ kind: 'unknown' })
  })
})
