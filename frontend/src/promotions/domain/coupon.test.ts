import { describe, expect, it } from 'vitest'
import { storeLocalToUnixSeconds } from '../../shared/domain/storeTime'
import { coupon, COUPON_NOW } from '../application/testing/fakePromotionsGateway'
import {
  couponDraftFrom,
  emptyCouponDraft,
  toCouponInput,
  validateCouponDraft,
  type CouponDraft,
} from './coupon'

const SP = 'America/Sao_Paulo'
const draft = (overrides: Partial<CouponDraft> = {}): CouponDraft => ({
  ...emptyCouponDraft(),
  code: 'BEMVINDO10',
  discountValue: '10',
  ...overrides,
})
const errors = (overrides: Partial<CouponDraft>) => validateCouponDraft(draft(overrides), SP)
const input = (overrides: Partial<CouponDraft>, timeZone = SP) =>
  toCouponInput(draft(overrides), timeZone)

describe('rascunho do cupom', () => {
  it('começa em rascunho e sem limites', () => {
    expect(emptyCouponDraft()).toEqual({
      code: '',
      discountType: 'percentage',
      discountValue: '',
      startsAt: '',
      expiresAt: '',
      usageLimit: '',
      perCustomerLimit: '',
      status: 'draft',
    })
    expect(errors({})).toEqual({})
  })

  it.each(['A', 'natal-2026_x', 'a'.repeat(64), '  VERAO  '])('aceita o código "%s"', (code) => {
    expect(errors({ code })).toEqual({})
  })

  it.each([
    ['', 'Informe o código.'],
    ['dez reais', 'Use só letras sem acento, números, hífen e sublinhado.'],
    ['PROMOÇÃO', 'Use só letras sem acento, números, hífen e sublinhado.'],
    ['10%', 'Use só letras sem acento, números, hífen e sublinhado.'],
    ['a'.repeat(65), 'Use no máximo 64 caracteres.'],
  ])('recusa o código "%s"', (code, message) => {
    expect(errors({ code })).toEqual({ code: message })
  })

  it('envia o código em maiúsculas', () => {
    expect(input({ code: ' natal-2026_x ' }).code).toBe('NATAL-2026_X')
  })

  it.each([
    ['percentage', '10', '10'],
    ['percentage', '12,5', '12.5'],
    ['percentage', '12.50', '12.50'],
    ['percentage', '100,00', '100.00'],
    ['fixed_brl', '0,01', '0.01'],
    ['fixed_brl', 'R$ 1.234,56', '1234.56'],
    // Não passa por ponto flutuante.
    ['fixed_brl', '123456789012,10', '123456789012.10'],
  ] as const)('aceita %s "%s" e envia "%s"', (discountType, discountValue, sent) => {
    expect(errors({ discountType, discountValue })).toEqual({})
    expect(input({ discountType, discountValue })).toMatchObject({
      discountType,
      discountValue: sent,
    })
  })

  it.each([
    ['percentage', '', 'Informe o valor.'],
    ['percentage', '0', 'O valor deve ser maior que zero.'],
    ['fixed_brl', '0,00', 'O valor deve ser maior que zero.'],
    ['fixed_brl', '-1', 'O valor deve ser maior que zero.'],
    ['percentage', '10,555', 'Use até duas casas decimais.'],
    ['percentage', '100,01', 'A porcentagem vai até 100.'],
    ['percentage', '101', 'A porcentagem vai até 100.'],
    ['percentage', 'dez', 'Use um valor válido, como 10 ou 12,50.'],
    ['fixed_brl', '1234567890123', 'O valor é grande demais.'],
  ] as const)('recusa %s "%s"', (discountType, discountValue, message) => {
    expect(errors({ discountType, discountValue })).toEqual({ discountValue: message })
  })

  it.each(['usageLimit', 'perCustomerLimit'] as const)('%s é inteiro a partir de 1', (key) => {
    const message = 'Use um número inteiro a partir de 1.'
    for (const value of ['0', '-1', '1,5', '1.5', 'x']) {
      expect(errors({ [key]: value })).toEqual({ [key]: message })
    }
    expect(errors({ [key]: '2147483648' })).toEqual({ [key]: 'Use no máximo 2147483647.' })
    expect(errors({ [key]: '2147483647' })).toEqual({})
    expect(input({ [key]: ' 0100 ' })[key]).toBe(100)
    expect(input({ [key]: ' ' })[key]).toBeNull()
  })

  it('converte as datas no fuso da loja', () => {
    const startsAt = '2026-12-28T23:37'
    expect(input({ startsAt }).startsAt).toBe(COUPON_NOW - 58)
    expect(input({ startsAt }, 'America/Manaus').startsAt).toBe(COUPON_NOW - 58 + 3600)
    expect(input({}).startsAt).toBeNull()
    expect(input({}).expiresAt).toBeNull()
  })

  it('o fim vem depois do início', () => {
    const startsAt = '2026-12-28T10:00'
    expect(errors({ startsAt, expiresAt: '2026-12-28T10:01' })).toEqual({})
    for (const expiresAt of [startsAt, '2026-12-27T10:00']) {
      expect(errors({ startsAt, expiresAt })).toEqual({
        expiresAt: 'O fim deve ser depois do início.',
      })
    }
    expect(errors({ startsAt: '2026-02-30T10:00' })).toEqual({ startsAt: 'Data inválida.' })
    expect(errors({ expiresAt: 'x' })).toEqual({ expiresAt: 'Data inválida.' })
  })

  it('cria com prioridade 0', () => {
    expect(input({})).toEqual({
      code: 'BEMVINDO10',
      discountType: 'percentage',
      discountValue: '10',
      startsAt: null,
      expiresAt: null,
      usageLimit: null,
      perCustomerLimit: null,
      priority: 0,
      status: 'draft',
    })
  })

  it('ao editar, preserva a prioridade e devolve todos os campos lidos', () => {
    const saved = coupon({
      discountType: 'fixed_brl',
      discountValue: '1234.50',
      startsAt: COUPON_NOW,
      expiresAt: COUPON_NOW + 90,
      usageLimit: 100,
      perCustomerLimit: 1,
      priority: 7,
      status: 'inactive',
    })
    const from = couponDraftFrom(saved, SP)
    expect(from).toEqual({
      code: 'BEMVINDO10',
      discountType: 'fixed_brl',
      discountValue: '1234,50',
      startsAt: '2026-12-28T23:37:58',
      expiresAt: '2026-12-28T23:39:28',
      usageLimit: '100',
      perCustomerLimit: '1',
      status: 'inactive',
    })
    const { id, redemptionCount } = saved
    expect({ id, redemptionCount, ...toCouponInput(from, SP, saved) }).toEqual(saved)
  })

  it('não move um horário repetido no fim do horário de verão se a data não mudou', () => {
    // 17/02/2018, 23:30 aconteceu duas vezes em São Paulo.
    const first = 1_518_917_400
    for (const startsAt of [first, first + 3600]) {
      const saved = coupon({ startsAt })
      const from = couponDraftFrom(saved, SP)
      expect(from.startsAt).toBe('2018-02-17T23:30')
      expect(toCouponInput({ ...from, usageLimit: '5' }, SP, saved).startsAt).toBe(startsAt)
    }
    const saved = coupon({ startsAt: first })
    expect(
      toCouponInput({ ...couponDraftFrom(saved, SP), startsAt: '2026-01-01T00:00' }, SP, saved)
        .startsAt,
    ).toBe(storeLocalToUnixSeconds('2026-01-01T00:00', SP))
  })
})
