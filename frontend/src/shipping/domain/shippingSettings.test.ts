import { describe, expect, it } from 'vitest'
import {
  emptyMethodDraft,
  emptyRegionDraft,
  isDraftEqual,
  toShippingDraft,
  toShippingInput,
} from './shippingSettings'
import { method, region, settings } from '../application/testing/fakeShippingGateway'

const keys = () => {
  let count = 0
  return () => `k${++count}`
}

const saved = settings({
  preparationDays: 2,
  regions: [
    region({
      methods: [
        method({ fee: '1234.50', freeShippingMinSubtotal: '199.90' }),
        method({ code: '2', name: 'Expressa', fee: '0.00', freeShippingMinSubtotal: null }),
      ],
    }),
  ],
})

describe('toShippingDraft', () => {
  it('mostra CEP com hífen, reais com vírgula e subtotal nulo em branco', () => {
    const draft = toShippingDraft(saved, keys())
    expect(draft.preparationDays).toBe('2')
    expect(draft.regions[0]).toMatchObject({
      name: 'Capital',
      postalCodeStart: '01000-000',
      postalCodeEnd: '01999-999',
    })
    expect(draft.regions[0].methods).toMatchObject([
      {
        name: 'Padrão',
        fee: '1234,50',
        freeShippingMinSubtotal: '199,90',
        transitMinDays: '2',
        transitMaxDays: '4',
      },
      { name: 'Expressa', fee: '0,00', freeShippingMinSubtotal: '' },
    ])
    const allKeys = draft.regions.flatMap((r) => [r.key, ...r.methods.map((m) => m.key)])
    expect(new Set(allKeys).size).toBe(3)
  })
})

describe('rascunhos vazios', () => {
  it('região nova tem uma modalidade vazia', () => {
    const draft = emptyRegionDraft(keys())
    expect(draft).toMatchObject({ name: '', postalCodeStart: '', postalCodeEnd: '' })
    expect(draft.methods).toHaveLength(1)
    expect(draft.methods[0].key).not.toBe(draft.key)
  })

  it('modalidade nova é toda em branco', () => {
    expect(emptyMethodDraft(() => 'm')).toEqual({
      key: 'm',
      name: '',
      fee: '',
      freeShippingMinSubtotal: '',
      transitMinDays: '',
      transitMaxDays: '',
    })
  })
})

describe('isDraftEqual', () => {
  it('ignora as chaves locais', () => {
    expect(
      isDraftEqual(
        toShippingDraft(saved, keys()),
        toShippingDraft(saved, () => 'x'),
      ),
    ).toBe(true)
  })

  it('percebe mudança em qualquer campo', () => {
    const draft = toShippingDraft(saved, keys())
    const changed = {
      ...draft,
      regions: [{ ...draft.regions[0], methods: draft.regions[0].methods.slice(0, 1) }],
    }
    expect(isDraftEqual(draft, changed)).toBe(false)
    expect(isDraftEqual(draft, { ...draft, preparationDays: '3' })).toBe(false)
  })
})

describe('toShippingInput', () => {
  it('monta o corpo exato do contrato', () => {
    const draft = toShippingDraft(saved, keys())
    draft.regions[0].name = '  Capital  '
    draft.regions[0].postalCodeStart = ' 01000-000 '
    draft.regions[0].methods[0].name = ' Padrão '
    expect(toShippingInput(draft)).toEqual({
      preparation_days: 2,
      regions: [
        {
          name: 'Capital',
          postal_code_start: '01000000',
          postal_code_end: '01999999',
          methods: [
            {
              name: 'Padrão',
              fee: { amount: '1234.50', currency: 'BRL' },
              free_shipping_min_subtotal: { amount: '199.90', currency: 'BRL' },
              transit_min_days: 2,
              transit_max_days: 4,
            },
            {
              name: 'Expressa',
              fee: { amount: '0.00', currency: 'BRL' },
              free_shipping_min_subtotal: null,
              transit_min_days: 2,
              transit_max_days: 4,
            },
          ],
        },
      ],
    })
  })
})
