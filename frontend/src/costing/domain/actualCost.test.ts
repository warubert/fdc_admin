import { describe, expect, it } from 'vitest'
import {
  COST_COMPONENTS,
  componentLabel,
  costText,
  isZeroDecimal,
  issueText,
  percentText,
  sourceKindLabel,
  type ActualCostIssue,
} from './actualCost'

const names = {
  materialName: (id: string) => (id === 'm' ? 'Algodão' : null),
  workCenterName: (id: string) => (id === 'w' ? 'CT-01 — Costura' : null),
  machineName: (id: string) => (id === 'k' ? 'MQ-01 — Reta' : null),
}
const issue = (
  code: ActualCostIssue['code'],
  referenceId: string | null,
  workDate: string | null = null,
): ActualCostIssue => ({ code, sourceId: 's', referenceId, workDate })

describe('custo real', () => {
  it('exibe os componentes em ordem fixa, com o total depois', () => {
    expect(COST_COMPONENTS).toEqual([
      'direct_material',
      'packaging',
      'material_loss',
      'labor',
      'machine',
      'overhead',
    ])
    expect([...COST_COMPONENTS, 'total' as const].map(componentLabel)).toEqual([
      'Materiais diretos',
      'Embalagem',
      'Perdas de material',
      'Mão de obra',
      'Máquina',
      'Overhead',
      'Total',
    ])
  })

  it('rotula a origem das linhas', () => {
    expect(
      (['material_consumption', 'material_loss', 'labor_entry', 'machine_entry'] as const).map(
        sourceKindLabel,
      ),
    ).toEqual(['Consumo', 'Perda', 'Mão de obra', 'Máquina'])
  })

  it('custo nulo é indisponível e as casas recebidas são preservadas', () => {
    expect(costText(null)).toBe('Indisponível')
    expect(costText('87.087500')).toBe('R$ 87,087500')
    expect(costText('10')).toBe('R$ 10,00')
    expect(costText('-1.5')).toBe('−R$ 1,50')
  })

  it.each(['0', '0.00', '-0.0', '000.000'])('"%s" é zero', (text) => {
    expect(isZeroDecimal(text)).toBe(true)
  })

  it.each(['0.000001', '1', '-0.1', ''])('"%s" não é zero', (text) => {
    expect(isZeroDecimal(text)).toBe(false)
  })

  it('distingue padrão zero de indisponível no percentual', () => {
    expect(percentText(null, '0.000000')).toBe('Sem percentual')
    expect(percentText(null, '10')).toBe('Indisponível')
    expect(percentText(null, null)).toBe('Indisponível')
    expect(percentText('12.5', '10')).toBe('12,50 %')
    // Variação indisponível (zero peças ou componente sem custo) prevalece sobre o padrão zero.
    expect(percentText(null, '0', null)).toBe('Indisponível')
    expect(percentText(null, '0', '3')).toBe('Sem percentual')
  })

  it('explica as quatro pendências com o nome e a data', () => {
    expect(issueText(issue('material_without_cost', 'm'), names)).toBe(
      'Material sem custo: Algodão.',
    )
    expect(issueText(issue('labor_rate_missing', 'w', '2026-12-21'), names)).toBe(
      'Falta taxa de mão de obra no centro CT-01 — Costura em 21/12/2026.',
    )
    expect(issueText(issue('machine_rate_missing', 'k', '2026-12-21'), names)).toBe(
      'Falta taxa da máquina MQ-01 — Reta em 21/12/2026.',
    )
    expect(issueText(issue('overhead_rate_missing', null, '2026-12-21'), names)).toBe(
      'Falta taxa de overhead vigente em 21/12/2026.',
    )
  })

  it('usa rótulos neutros sem nome e omite a data ausente', () => {
    expect(issueText(issue('material_without_cost', 'x'), names)).toBe(
      'Material sem custo: Material não identificado.',
    )
    expect(issueText(issue('labor_rate_missing', null), names)).toBe(
      'Falta taxa de mão de obra no centro Centro não identificado.',
    )
    expect(issueText(issue('machine_rate_missing', 'x'), names)).toBe(
      'Falta taxa da máquina Máquina não identificada.',
    )
    expect(issueText(issue('overhead_rate_missing', null), names)).toBe(
      'Falta taxa de overhead vigente.',
    )
  })
})
