import { describe, expect, it } from 'vitest'
import { formatExpiry, validateInvitation } from './invitation'

const invalid = (email: string, role: '' | 'auditor' = 'auditor') =>
  validateInvitation({ email, role })

describe('validateInvitation', () => {
  it('apara os espaços do e-mail', () => {
    expect(validateInvitation({ email: '  nova@example.test ', role: 'auditor' })).toEqual({
      ok: true,
      value: { email: 'nova@example.test', role: 'auditor' },
    })
  })

  it('exige e-mail e papel', () => {
    expect(invalid('   ', '')).toEqual({
      ok: false,
      errors: { email: 'required', role: 'required' },
    })
  })

  it.each(['nova', 'nova@', '@example.test', 'nova@example', 'no va@example.test', 'a@@b.co'])(
    'recusa o formato %s',
    (email) => {
      expect(invalid(email)).toEqual({ ok: false, errors: { email: 'invalid' } })
    },
  )

  it('limita o e-mail a 254 caracteres', () => {
    const at = (length: number) => `${'a'.repeat(length - '@b.co'.length)}@b.co`
    expect(invalid(at(254)).ok).toBe(true)
    expect(invalid(at(255))).toEqual({ ok: false, errors: { email: 'invalid' } })
  })
})

describe('formatExpiry', () => {
  // 2027-01-15T08:00:00Z
  const expiresAt = Date.UTC(2027, 0, 15, 8) / 1000

  it('mostra data e hora no fuso informado', () => {
    expect(formatExpiry(expiresAt, 'America/Sao_Paulo')).toBe('15/01/2027, 05:00')
    expect(formatExpiry(expiresAt, 'UTC')).toBe('15/01/2027, 08:00')
  })
})
