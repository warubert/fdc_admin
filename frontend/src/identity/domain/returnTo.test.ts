import { describe, expect, it } from 'vitest'
import { sanitizeReturnTo } from './returnTo'

describe('sanitizeReturnTo', () => {
  it.each(['/', '/x?y=1', '/produtos/123', '/loginx', '/a#b'])('aceita %j', (value) => {
    expect(sanitizeReturnTo(value)).toBe(value)
  })

  it.each([
    null,
    undefined,
    '',
    'relativo',
    '//evil.example',
    'https://evil.example',
    'javascript:alert(1)',
    '\\\\evil.example',
    '/\\evil.example',
    '/a\\b',
    '/a\nb',
    '/a\u0000b',
    '/a\u007fb',
    '/login',
    '/login?returnTo=/x',
    '/login/',
    '/login#x',
    '/' + 'a'.repeat(2048),
  ])('rejeita %j', (value) => {
    expect(sanitizeReturnTo(value)).toBe('/')
  })

  it('aceita exatamente 2048 caracteres', () => {
    const value = '/' + 'a'.repeat(2047)
    expect(sanitizeReturnTo(value)).toBe(value)
  })
})
