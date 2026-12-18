import { describe, expect, it } from 'vitest'
import {
  formatDelta,
  formatOccurredAt,
  formatQuantity,
  movementTypeLabel,
  reasonLabel,
  STORE_TIME_ZONE,
} from './stockFormat'

describe('formatQuantity', () => {
  it.each([
    [12, '12 un.'],
    [0, '0 un.'],
    [1234, '1.234 un.'],
    [-2, '-2 un.'],
    [1234567, '1.234.567 un.'],
  ])('%j → %j', (value, text) => expect(formatQuantity(value)).toBe(text))
})

describe('formatDelta', () => {
  it.each([
    [10, '+10'],
    [-3, '−3'],
    [1500, '+1.500'],
    [-1500, '−1.500'],
  ])('%j → %j', (value, text) => expect(formatDelta(value)).toBe(text))
})

describe('movementTypeLabel', () => {
  it('traduz os tipos', () => {
    expect(movementTypeLabel('inbound')).toBe('Entrada')
    expect(movementTypeLabel('outbound')).toBe('Saída')
    expect(movementTypeLabel('adjustment')).toBe('Ajuste')
  })
})

describe('reasonLabel', () => {
  it.each([
    ['opening_stock', 'Estoque inicial'],
    ['inventory_count', 'Contagem de inventário'],
    ['damage', 'Avaria'],
    ['loss', 'Perda'],
    ['internal_use', 'Uso interno'],
    ['return', 'Devolução'],
    ['other', 'Outro'],
    ['production_output', 'Entrada da produção'],
    ['production_output_reversal', 'Estorno de entrada da produção'],
    ['qualquer_coisa', 'Outro motivo'],
  ])('%s → %s', (reason, label) => expect(reasonLabel(reason)).toBe(label))
})

describe('formatOccurredAt', () => {
  it('converte UTC para o fuso da loja', () => {
    expect(STORE_TIME_ZONE).toBe('America/Sao_Paulo')
    expect(formatOccurredAt('2026-12-18T17:05:00Z')).toBe('18/12/2026, 14:05')
  })
})
