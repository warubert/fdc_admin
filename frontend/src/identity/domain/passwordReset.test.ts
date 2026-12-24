import { describe, expect, it } from 'vitest'
import { normalizeResetToken, validatePasswordReset } from './passwordReset'

const token = 'ab'.repeat(32)

describe('normalizeResetToken', () => {
  it('remove espaços e quebras de linha copiados do e-mail', () => {
    expect(normalizeResetToken(`  ${token.slice(0, 30)}\n${token.slice(30)} `)).toBe(token)
  })

  it('trata ausência como vazio', () => {
    expect(normalizeResetToken(null)).toBe('')
  })
})

describe('validatePasswordReset', () => {
  const valid = { token, newPassword: 'senha-forte-123', confirmation: 'senha-forte-123' }

  it('aceita token de 64 caracteres e senha de 12 a 1024 caracteres iguais', () => {
    expect(validatePasswordReset(valid)).toEqual({})
    expect(
      validatePasswordReset({
        ...valid,
        newPassword: 'x'.repeat(12),
        confirmation: 'x'.repeat(12),
      }),
    ).toEqual({})
  })

  it.each(['', 'abc', 'a'.repeat(63), 'a'.repeat(65)])(
    'recusa token com tamanho errado (%s)',
    (value) => {
      expect(validatePasswordReset({ ...valid, token: value }).token).toBe(
        'Cole o token de 64 caracteres recebido por e-mail.',
      )
    },
  )

  it('recusa senha curta', () => {
    const short = 'x'.repeat(11)
    expect(
      validatePasswordReset({ ...valid, newPassword: short, confirmation: short }).newPassword,
    ).toBe('A nova senha precisa ter pelo menos 12 caracteres.')
  })

  it('recusa senha acima de 1024 caracteres', () => {
    const long = 'x'.repeat(1025)
    expect(
      validatePasswordReset({ ...valid, newPassword: long, confirmation: long }).newPassword,
    ).toBe('A nova senha pode ter no máximo 1024 caracteres.')
  })

  it('recusa confirmação diferente', () => {
    expect(validatePasswordReset({ ...valid, confirmation: 'outra-senha-123' }).confirmation).toBe(
      'As senhas não coincidem.',
    )
  })
})
