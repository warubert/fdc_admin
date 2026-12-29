import { describe, expect, it } from 'vitest'
import {
  hasErrors,
  validateShippingDraft,
  type MethodDraft,
  type RegionDraft,
  type ShippingDraft,
} from './shippingSettings'

const method = (overrides: Partial<MethodDraft> = {}): MethodDraft => ({
  key: 'm1',
  name: 'Padrão',
  fee: '15,00',
  freeShippingMinSubtotal: '',
  transitMinDays: '2',
  transitMaxDays: '4',
  ...overrides,
})

const region = (overrides: Partial<RegionDraft> = {}): RegionDraft => ({
  key: 'r1',
  name: 'Capital',
  postalCodeStart: '01000-000',
  postalCodeEnd: '01999-999',
  methods: [method()],
  ...overrides,
})

const draft = (overrides: Partial<ShippingDraft> = {}): ShippingDraft => ({
  preparationDays: '2',
  regions: [region()],
  ...overrides,
})

const regionErrors = (overrides: Partial<RegionDraft>) =>
  validateShippingDraft(draft({ regions: [region(overrides)] })).byRegion.r1
const methodErrors = (overrides: Partial<MethodDraft>) =>
  validateShippingDraft(draft({ regions: [region({ methods: [method(overrides)] })] })).byMethod.m1

describe('validateShippingDraft', () => {
  it('um rascunho válido não tem erros, mesmo sem regiões', () => {
    expect(hasErrors(validateShippingDraft(draft()))).toBe(false)
    expect(hasErrors(validateShippingDraft(draft({ preparationDays: '0', regions: [] })))).toBe(
      false,
    )
  })

  it.each([
    ['', 'required'],
    ['1,5', 'not_integer'],
    ['dois', 'not_integer'],
    ['31', 'out_of_range'],
    ['-1', 'out_of_range'],
  ])('dias de preparo %j → %s', (preparationDays, error) => {
    const errors = validateShippingDraft(draft({ preparationDays }))
    expect(errors.preparationDays).toBe(error)
    expect(hasErrors(errors)).toBe(true)
  })

  it('aceita 30 dias de preparo', () => {
    expect(validateShippingDraft(draft({ preparationDays: '30' })).preparationDays).toBeUndefined()
  })

  it('no máximo 200 regiões', () => {
    const many = (count: number) =>
      Array.from({ length: count }, (_, index) =>
        region({
          key: `r${index}`,
          name: `Região ${index}`,
          postalCodeStart: String(10_000_000 + index),
          postalCodeEnd: String(10_000_000 + index),
          methods: [method({ key: `m${index}` })],
        }),
      )
    expect(validateShippingDraft(draft({ regions: many(200) })).regions).toBeUndefined()
    expect(validateShippingDraft(draft({ regions: many(201) })).regions).toBe('too_many')
  })

  it.each([
    ['   ', 'required'],
    ['a'.repeat(81), 'too_long'],
  ])('nome de região %j → %s', (name, error) => {
    expect(regionErrors({ name })?.name).toBe(error)
  })

  it('nome de região com 80 caracteres é válido', () => {
    expect(regionErrors({ name: 'a'.repeat(80) })).toBeUndefined()
  })

  it('nomes de região repetidos são marcados', () => {
    const errors = validateShippingDraft(
      draft({
        regions: [
          region(),
          region({
            key: 'r2',
            name: ' Capital ',
            postalCodeStart: '02000-000',
            postalCodeEnd: '02999-999',
            methods: [method({ key: 'm2' })],
          }),
        ],
      }),
    )
    expect(errors.byRegion.r1?.name).toBe('duplicate')
    expect(errors.byRegion.r2?.name).toBe('duplicate')
    expect(errors.byMethod).toEqual({})
  })

  it.each(['postalCodeStart', 'postalCodeEnd'] as const)('%s obrigatório e válido', (field) => {
    expect(regionErrors({ [field]: '' })?.[field]).toBe('required')
    expect(regionErrors({ [field]: '1234567' })?.[field]).toBe('invalid')
  })

  it('faixa invertida', () => {
    expect(regionErrors({ postalCodeStart: '02000-000', postalCodeEnd: '01000-000' })?.range).toBe(
      'inverted',
    )
    expect(
      regionErrors({ postalCodeStart: '01000-000', postalCodeEnd: '01000-000' }),
    ).toBeUndefined()
  })

  it('no máximo 5 modalidades', () => {
    const many = (count: number) =>
      Array.from({ length: count }, (_, index) =>
        method({ key: `m${index}`, name: `Modalidade ${index}` }),
      )
    expect(regionErrors({ methods: many(5) })).toBeUndefined()
    expect(regionErrors({ methods: many(6) })?.methods).toBe('too_many')
  })

  it.each([
    ['', 'required'],
    ['a'.repeat(61), 'too_long'],
  ])('nome de modalidade %j → %s', (name, error) => {
    expect(methodErrors({ name })?.name).toBe(error)
  })

  it('nome de modalidade repetido só dentro da mesma região', () => {
    const same = validateShippingDraft(
      draft({ regions: [region({ methods: [method(), method({ key: 'm2' })] })] }),
    )
    expect(same.byMethod.m1?.name).toBe('duplicate')
    expect(same.byMethod.m2?.name).toBe('duplicate')
    const other = validateShippingDraft(
      draft({
        regions: [
          region(),
          region({
            key: 'r2',
            name: 'Interior',
            postalCodeStart: '13000-000',
            postalCodeEnd: '13999-999',
            methods: [method({ key: 'm2' })],
          }),
        ],
      }),
    )
    expect(hasErrors(other)).toBe(false)
  })

  describe.each(['fee', 'freeShippingMinSubtotal'] as const)('%s', (field) => {
    it.each([
      ['1,234', 'too_many_decimals'],
      ['-1', 'negative'],
      ['abc', 'invalid'],
      ['10000000', 'too_large'],
      ['10.000.000,00', 'too_large'],
    ])('%j → %s', (text, error) => {
      expect(methodErrors({ [field]: text })?.[field]).toBe(error)
    })

    it.each(['0', '0,00', '9999999,99', '9.999.999,99', '12.5'])('%j é válido', (text) => {
      expect(methodErrors({ [field]: text })).toBeUndefined()
    })
  })

  it('tarifa é obrigatória; subtotal em branco é válido', () => {
    expect(methodErrors({ fee: '' })?.fee).toBe('required')
    expect(methodErrors({ freeShippingMinSubtotal: '  ' })).toBeUndefined()
  })

  it.each(['transitMinDays', 'transitMaxDays'] as const)('%s inteiro de 0 a 60', (field) => {
    expect(methodErrors({ [field]: '' })?.[field]).toBe('required')
    expect(methodErrors({ [field]: '2,5' })?.[field]).toBe('not_integer')
    expect(methodErrors({ [field]: '61' })?.[field]).toBe('out_of_range')
  })

  it('prazo mínimo maior que o máximo', () => {
    expect(methodErrors({ transitMinDays: '5', transitMaxDays: '4' })?.transit).toBe('inverted')
    expect(methodErrors({ transitMinDays: '0', transitMaxDays: '0' })).toBeUndefined()
    expect(methodErrors({ transitMinDays: '60', transitMaxDays: '60' })).toBeUndefined()
  })
})
