import { describe, expect, it } from 'vitest'
import {
  availabilityText,
  dueDateText,
  kindLabel,
  materialKindLabel,
  operationStatusLabel,
  orderStatusLabel,
  quantityText,
  recordKindLabel,
  reservationStatusLabel,
} from './productionFormat'

describe('rótulos', () => {
  it('estados da ordem', () => {
    expect(
      (
        [
          'draft',
          'planned',
          'released',
          'in_progress',
          'paused',
          'completed',
          'closed',
          'cancelled',
        ] as const
      ).map(orderStatusLabel),
    ).toEqual([
      'Rascunho',
      'Planejada',
      'Liberada',
      'Em produção',
      'Pausada',
      'Concluída',
      'Encerrada',
      'Cancelada',
    ])
  })

  it('operações, materiais, reservas e apontamentos', () => {
    expect(
      (['pending', 'in_progress', 'paused', 'completed'] as const).map(operationStatusLabel),
    ).toEqual(['Pendente', 'Em andamento', 'Pausada', 'Concluída'])
    expect(materialKindLabel('direct_material')).toBe('Matéria-prima')
    expect(materialKindLabel('packaging')).toBe('Embalagem')
    expect(reservationStatusLabel('active')).toBe('Ativa')
    expect(reservationStatusLabel('released')).toBe('Liberada')
    expect(
      (['consumption', 'loss', 'labor', 'machine', 'scrap'] as const).map(recordKindLabel),
    ).toEqual(['Consumo', 'Perda', 'Mão de obra', 'Máquina', 'Refugo'])
    expect(kindLabel).toBe(recordKindLabel)
  })
})

describe('textos', () => {
  it('quantidades e minutos sem arredondar', () => {
    expect(quantityText('1234.500000')).toBe('1.234,5')
    expect(quantityText('0.000001')).toBe('0,000001')
  })

  it('disponível negativo mantém o sinal', () => {
    expect(availabilityText('-2.5')).toBe('−2,5')
    expect(availabilityText('3')).toBe('3')
  })

  it('"Sem prazo" para prazo nulo', () => {
    expect(dueDateText(null)).toBe('Sem prazo')
    expect(dueDateText('2026-12-31')).toBe('31/12/2026')
  })
})
