import { describe, expect, it } from 'vitest'
import { isNotStarted } from './costingError'

describe('isNotStarted', () => {
  it('só reconhece o conflito not_started', () => {
    expect(isNotStarted({ kind: 'conflict', code: 'not_started' })).toBe(true)
    expect(isNotStarted({ kind: 'conflict' })).toBe(false)
    expect(isNotStarted({ kind: 'not_found' })).toBe(false)
    expect(isNotStarted(undefined)).toBe(false)
  })
})
