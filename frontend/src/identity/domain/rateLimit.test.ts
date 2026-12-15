import { describe, expect, it } from 'vitest'
import { parseRetryAfter } from './rateLimit'

describe('parseRetryAfter', () => {
  it('usa o número inteiro de segundos informado', () => {
    expect(parseRetryAfter('1')).toBe(1)
    expect(parseRetryAfter('42')).toBe(42)
  })

  it.each([null, undefined, '', '0', '-5', 'abc', '1.5', 'Wed, 21 Oct 2026 07:28:00 GMT'])(
    'usa 60 s para %j',
    (value) => {
      expect(parseRetryAfter(value)).toBe(60)
    },
  )
})
