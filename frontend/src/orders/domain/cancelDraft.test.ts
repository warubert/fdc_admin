import { describe, expect, it } from 'vitest'
import { NOTE_MAX_LENGTH, toCancelRequest, validateCancelDraft } from './cancelDraft'

describe('rascunho de cancelamento', () => {
  it('exige o motivo', () => {
    expect(validateCancelDraft({ reason: '', note: '' })).toEqual({ reason: 'required' })
  })

  it('observação obrigatória só com "Outro", de 1 a 500 após aparar', () => {
    expect(validateCancelDraft({ reason: 'out_of_stock', note: '' })).toEqual({})
    expect(validateCancelDraft({ reason: 'other', note: '   ' })).toEqual({ note: 'required' })
    const max = 'a'.repeat(NOTE_MAX_LENGTH)
    expect(NOTE_MAX_LENGTH).toBe(500)
    expect(validateCancelDraft({ reason: 'other', note: ` ${max} ` })).toEqual({})
    expect(validateCancelDraft({ reason: 'other', note: `${max}a` })).toEqual({ note: 'too_long' })
    expect(validateCancelDraft({ reason: 'out_of_stock', note: `${max}a` })).toEqual({
      note: 'too_long',
    })
  })

  it('monta o pedido com a observação aparada ou nula', () => {
    expect(toCancelRequest({ reason: 'other', note: ' x ' })).toEqual({
      reason: 'other',
      note: 'x',
    })
    expect(toCancelRequest({ reason: 'customer_request', note: '  ' })).toEqual({
      reason: 'customer_request',
      note: null,
    })
  })
})
