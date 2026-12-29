import { describe, expect, it } from 'vitest'
import { moveItem, sameOrder } from './order'

const ids = ['a', 'b', 'c', 'd']

describe('moveItem', () => {
  it('move para frente, para trás e entre os extremos', () => {
    expect(moveItem(ids, 0, 2)).toEqual(['b', 'c', 'a', 'd'])
    expect(moveItem(ids, 2, 0)).toEqual(['c', 'a', 'b', 'd'])
    expect(moveItem(ids, 3, 0)).toEqual(['d', 'a', 'b', 'c'])
    expect(moveItem(ids, 0, 3)).toEqual(['b', 'c', 'd', 'a'])
    expect(ids).toEqual(['a', 'b', 'c', 'd'])
  })

  it.each([
    [-1, 0],
    [0, 4],
    [4, 0],
    [0.5, 1],
  ])('mantém a lista com índices inválidos (%s, %s)', (from, to) => {
    expect(moveItem(ids, from, to)).toEqual(ids)
  })
})

describe('sameOrder', () => {
  it('compara posição a posição', () => {
    expect(sameOrder(ids, [...ids])).toBe(true)
    expect(sameOrder(ids, ['b', 'a', 'c', 'd'])).toBe(false)
    expect(sameOrder(ids, ['a', 'b', 'c'])).toBe(false)
  })
})
