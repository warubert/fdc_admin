import { describe, expect, it } from 'vitest'
import {
  MAX_LIST_OFFSET,
  hasNextPage,
  isBeyondOffsetLimit,
  pageOffset,
  parsePageParam,
} from './listPagination'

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

describe('MAX_LIST_OFFSET', () => {
  it('é o deslocamento máximo do contrato v1.2.0', () => {
    expect(MAX_LIST_OFFSET).toBe(10_000)
  })
})

describe('pageOffset', () => {
  it('calcula o deslocamento pela página e pelo tamanho', () => {
    expect(pageOffset(1, 25)).toBe(0)
    expect(pageOffset(2, 25)).toBe(25)
    expect(pageOffset(3, 100)).toBe(200)
  })
})

describe('isBeyondOffsetLimit', () => {
  it('com 25 por página, a 401 é a última permitida', () => {
    expect(isBeyondOffsetLimit(401, 25)).toBe(false)
    expect(isBeyondOffsetLimit(402, 25)).toBe(true)
  })

  it('com 100 por página, a 101 é a última permitida', () => {
    expect(isBeyondOffsetLimit(101, 100)).toBe(false)
    expect(isBeyondOffsetLimit(102, 100)).toBe(true)
  })
})

describe('hasNextPage', () => {
  it('há próxima quando a página veio completa e a seguinte cabe no limite', () => {
    expect(hasNextPage(25, 400, 25)).toBe(true)
    expect(hasNextPage(25, 1, 25)).toBe(true)
  })

  it('não há próxima depois da última página permitida', () => {
    expect(hasNextPage(25, 401, 25)).toBe(false)
  })

  it('não há próxima quando a página veio incompleta', () => {
    expect(hasNextPage(24, 1, 25)).toBe(false)
    expect(hasNextPage(0, 1, 25)).toBe(false)
  })
})
