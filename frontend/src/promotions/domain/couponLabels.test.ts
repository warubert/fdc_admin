import { describe, expect, it } from 'vitest'
import { coupon, COUPON_NOW as NOW } from '../application/testing/fakePromotionsGateway'
import { formatDiscount, formatUses, formatValidity, situationLabel } from './couponLabels'

const SP = 'America/Sao_Paulo'

describe('rótulos do cupom', () => {
  it.each([
    ['percentage', '10', '10%'],
    ['percentage', '10.00', '10%'],
    ['percentage', '12.50', '12,5%'],
    ['percentage', '0.05', '0,05%'],
    ['fixed_brl', '30', 'R$ 30,00'],
    ['fixed_brl', '1234.5', 'R$ 1.234,50'],
  ] as const)('%s %s → %s', (discountType, discountValue, text) => {
    expect(formatDiscount(coupon({ discountType, discountValue }))).toBe(text)
  })

  it('usos com e sem limite', () => {
    expect(formatUses(coupon({ redemptionCount: 3, usageLimit: 100 }))).toBe('3 de 100')
    expect(formatUses(coupon({ redemptionCount: 3 }))).toBe('3')
  })

  it.each([
    [{ status: 'draft' }, 'Rascunho'],
    [{ status: 'inactive' }, 'Inativo'],
    [{ status: 'archived' }, 'Arquivado'],
    [{}, 'Ativo'],
    [{ startsAt: NOW + 1 }, 'Programado'],
    [{ startsAt: NOW }, 'Ativo'],
    [{ expiresAt: NOW }, 'Vencido'],
    [{ expiresAt: NOW + 1 }, 'Ativo'],
    [{ usageLimit: 3, redemptionCount: 3 }, 'Esgotado'],
    [{ usageLimit: 3, redemptionCount: 4 }, 'Esgotado'],
    [{ usageLimit: 3, redemptionCount: 2 }, 'Ativo'],
    [{ expiresAt: NOW, usageLimit: 1, redemptionCount: 1 }, 'Vencido'],
    [{ status: 'inactive', expiresAt: NOW }, 'Inativo'],
  ] as const)('%j → %s', (overrides, label) => {
    expect(situationLabel(coupon(overrides), NOW)).toBe(label)
  })

  it('validade no fuso da loja', () => {
    expect(formatValidity(coupon(), SP)).toBe('Sem prazo')
    expect(formatValidity(coupon({ startsAt: NOW }), SP)).toBe('A partir de 28/12/2026, 23:37')
    expect(formatValidity(coupon({ expiresAt: NOW }), SP)).toBe('Até 28/12/2026, 23:37')
    expect(formatValidity(coupon({ startsAt: NOW, expiresAt: NOW + 60 }), 'America/Manaus')).toBe(
      'De 28/12/2026, 22:37 a 28/12/2026, 22:38',
    )
  })
})
