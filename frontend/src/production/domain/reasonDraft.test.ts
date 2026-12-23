import { describe, expect, it } from 'vitest'
import {
  REASON_MAX,
  validateClosingNote,
  validateCompletionReason,
  validateReason,
} from './reasonDraft'

describe('validateReason (cancelar, pausar, estornar)', () => {
  it.each(['', '   ', '\n\t'])('recusa vazio ou só espaços: %j', (text) => {
    expect(validateReason(text)).toEqual({ ok: false, error: 'required' })
  })

  it('apara os espaços das pontas e mantém o miolo', () => {
    expect(validateReason('  Falta  de linha \n')).toEqual({ ok: true, value: 'Falta  de linha' })
  })

  it('aceita 500 caracteres e recusa 501', () => {
    expect(REASON_MAX).toBe(500)
    expect(validateReason('a'.repeat(500)).ok).toBe(true)
    expect(validateReason('a'.repeat(501))).toEqual({ ok: false, error: 'too_long' })
  })

  it('conta o limite depois do trim', () => {
    expect(validateReason(` ${'a'.repeat(500)} `).ok).toBe(true)
  })
})

describe('validateCompletionReason', () => {
  it('é obrigatório só quando as peças boas ficam abaixo da quantidade', () => {
    expect(validateCompletionReason('', 3, 10)).toEqual({ ok: false, error: 'required' })
    expect(validateCompletionReason('  ', 9, 10)).toEqual({ ok: false, error: 'required' })
    expect(validateCompletionReason('', 10, 10)).toEqual({ ok: true, value: null })
    expect(validateCompletionReason('', 12, 10)).toEqual({ ok: true, value: null })
  })

  it('envia o motivo aparado quando preenchido, mesmo sem ser exigido', () => {
    expect(validateCompletionReason(' Sobrou ', 10, 10)).toEqual({ ok: true, value: 'Sobrou' })
    expect(validateCompletionReason(' Faltou ', 2, 10)).toEqual({ ok: true, value: 'Faltou' })
  })

  it('limita a 500 caracteres', () => {
    expect(validateCompletionReason('a'.repeat(501), 10, 10)).toEqual({
      ok: false,
      error: 'too_long',
    })
  })
})

describe('validateClosingNote', () => {
  it('vazia ou só espaços vira nulo (omitida)', () => {
    expect(validateClosingNote('')).toEqual({ ok: true, value: null })
    expect(validateClosingNote('   ')).toEqual({ ok: true, value: null })
  })

  it('apara e aceita até 500', () => {
    expect(validateClosingNote(' Conferida ')).toEqual({ ok: true, value: 'Conferida' })
    expect(validateClosingNote('a'.repeat(500)).ok).toBe(true)
    expect(validateClosingNote('a'.repeat(501))).toEqual({ ok: false, error: 'too_long' })
  })
})
