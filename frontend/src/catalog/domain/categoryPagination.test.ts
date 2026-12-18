import { describe, expect, it } from 'vitest'
import {
  CATEGORY_PAGE_SIZE,
  INDEX_MAX_PAGES,
  INDEX_PAGE_SIZE,
  hasNextPage,
  pageAfterDelete,
  pageOffset,
  parsePageParam,
} from './categoryPagination'

describe('parsePageParam', () => {
  it('trata ausência como a primeira página, sem normalizar', () => {
    expect(parsePageParam(null)).toEqual({ page: 1, normalized: false })
    expect(parsePageParam(undefined)).toEqual({ page: 1, normalized: false })
  })

  it.each(['abc', '0', '-1', '1.5', '01', '', ' 2', '2a', '1e2'])(
    'valor inválido %j vai à primeira página e pede normalização',
    (raw) => {
      expect(parsePageParam(raw)).toEqual({ page: 1, normalized: true })
    },
  )

  it('aceita inteiros decimais a partir de 1', () => {
    expect(parsePageParam('1')).toEqual({ page: 1, normalized: false })
    expect(parsePageParam('3')).toEqual({ page: 3, normalized: false })
    expect(parsePageParam('120')).toEqual({ page: 120, normalized: false })
  })

  it('recusa números grandes demais para um inteiro seguro', () => {
    expect(parsePageParam('9'.repeat(20))).toEqual({ page: 1, normalized: true })
  })
})

describe('constantes', () => {
  it('seguem o modelo de dados', () => {
    expect(CATEGORY_PAGE_SIZE).toBe(25)
    expect(INDEX_PAGE_SIZE).toBe(100)
    expect(INDEX_MAX_PAGES).toBe(10)
  })
})

describe('pageOffset', () => {
  it('calcula o deslocamento pela página', () => {
    expect(pageOffset(1)).toBe(0)
    expect(pageOffset(2)).toBe(25)
    expect(pageOffset(5)).toBe(100)
  })
})

describe('hasNextPage', () => {
  it('só há próxima página quando a atual está completa', () => {
    expect(hasNextPage(25)).toBe(true)
    expect(hasNextPage(24)).toBe(false)
    expect(hasNextPage(0)).toBe(false)
  })

  it('respeita o deslocamento máximo de 10.000 (FR-031)', () => {
    expect(hasNextPage(25, 400)).toBe(true)
    expect(hasNextPage(25, 401)).toBe(false)
    expect(hasNextPage(25, 1)).toBe(true)
  })
})

describe('pageAfterDelete', () => {
  it('volta uma página quando a atual fica vazia e não é a primeira', () => {
    expect(pageAfterDelete(3, 0)).toBe(2)
  })

  it('mantém a página quando ainda há itens ou já é a primeira', () => {
    expect(pageAfterDelete(3, 4)).toBe(3)
    expect(pageAfterDelete(1, 0)).toBe(1)
  })
})
