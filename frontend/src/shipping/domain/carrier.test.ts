import { describe, expect, it } from 'vitest'
import { carrier } from '../application/testing/fakeShippingGateway'
import { isCarrierInUse, toCarrierDraft, toCarrierInput, validateCarrierDraft } from './carrier'

const draft = { enabled: true, originPostalCode: '50000-123', freeShippingMinSubtotal: '400,00' }

describe('SuperFrete', () => {
  it('rascunho no formato da tela e corpo com os três campos', () => {
    expect(toCarrierDraft(carrier())).toEqual(draft)
    expect(toCarrierInput(draft)).toEqual({
      enabled: true,
      origin_postal_code: '50000123',
      free_shipping_min_subtotal: { amount: '400.00', currency: 'BRL' },
    })
    expect(
      toCarrierInput({ enabled: false, originPostalCode: ' ', freeShippingMinSubtotal: '' }),
    ).toEqual({ enabled: false, origin_postal_code: null, free_shipping_min_subtotal: null })
  })

  it.each([
    [{}, {}],
    [{ originPostalCode: '' }, { originPostalCode: 'required' }],
    [{ originPostalCode: '', enabled: false }, {}],
    [{ originPostalCode: '123', enabled: false }, { originPostalCode: 'invalid' }],
    [{ freeShippingMinSubtotal: '' }, {}],
    [{ freeShippingMinSubtotal: '1,999' }, { freeShippingMinSubtotal: 'too_many_decimals' }],
    [{ freeShippingMinSubtotal: '10000000' }, { freeShippingMinSubtotal: 'too_large' }],
  ])('valida %j → %j', (change, errors) => {
    expect(validateCarrierDraft({ ...draft, ...change })).toEqual(errors)
  })

  it('em uso só disponível, ativado e conectado', () => {
    expect(isCarrierInUse(carrier())).toBe(true)
    expect(isCarrierInUse(carrier({ available: false }))).toBe(false)
    expect(isCarrierInUse(carrier({ enabled: false }))).toBe(false)
    expect(isCarrierInUse(carrier({ status: 'rejected' }))).toBe(false)
  })
})
