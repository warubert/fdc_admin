import { describe, expect, it } from 'vitest'
import {
  addCostLine,
  draftFromCosts,
  formatMargin,
  formatPercent,
  hasCostDraftErrors,
  isCostDraftDirty,
  parseLossPercentInput,
  removeCostLine,
  validateCostDraft,
  type VariantCostDraft,
  type VariantCosts,
} from './variantCosts'

const costs = (overrides: Partial<VariantCosts> = {}): VariantCosts => ({
  variantId: 'v1',
  lines: [
    {
      materialId: 'm1',
      materialName: 'Tecido',
      baseUnit: 'm',
      quantity: '1.5',
      unitCost: '20.000000',
      cost: '30.00',
    },
  ],
  laborCost: '12.00',
  machineCost: '3.20',
  lossPercent: '10.00',
  materialsCost: '30.00',
  lossCost: '3.00',
  totalCost: '48.20',
  effectivePrice: '89.90',
  margin: '41.70',
  marginPercent: '46.38',
  materialsWithoutCost: [],
  ...overrides,
})

const draft = (overrides: Partial<VariantCostDraft> = {}): VariantCostDraft => ({
  ...draftFromCosts(costs()),
  ...overrides,
})

describe('draftFromCosts', () => {
  it('leva os valores do servidor para o formato do campo', () => {
    expect(draftFromCosts(costs())).toEqual({
      lines: [{ materialId: 'm1', materialName: 'Tecido', baseUnit: 'm', quantityText: '1,5' }],
      laborText: '12,00',
      machineText: '3,20',
      lossText: '10,00',
    })
  })
})

describe('parseLossPercentInput', () => {
  it.each([
    ['0', '0'],
    ['10', '10'],
    ['12,5', '12.5'],
    ['99,99', '99.99'],
    ['100', '100'],
    ['100,00', '100.00'],
  ])('aceita %j como %j', (text, value) => {
    expect(parseLossPercentInput(text)).toEqual({ ok: true, value })
  })

  it.each([
    ['', 'required'],
    ['-1', 'negative'],
    ['abc', 'invalid'],
    ['10,123', 'too_many_decimals'],
    ['100,01', 'above_100'],
    ['101', 'above_100'],
    ['1000', 'above_100'],
  ])('recusa %j com %s', (text, error) => {
    expect(parseLossPercentInput(text)).toEqual({ ok: false, error })
  })
})

describe('validateCostDraft', () => {
  it('normaliza o pedido completo, na ordem das linhas', () => {
    const value = draft({
      lines: [
        { materialId: 'm1', materialName: 'Tecido', baseUnit: 'm', quantityText: '1,5' },
        { materialId: 'm2', materialName: 'Botão', baseUnit: 'unit', quantityText: '4' },
      ],
    })
    expect(validateCostDraft(value)).toEqual({
      ok: true,
      input: {
        materials: [
          { materialId: 'm1', quantity: '1.5' },
          { materialId: 'm2', quantity: '4' },
        ],
        laborCost: '12.00',
        machineCost: '3.20',
        lossPercent: '10.00',
      },
    })
  })

  it('aceita a ficha sem materiais', () => {
    expect(validateCostDraft(draft({ lines: [] }))).toMatchObject({
      ok: true,
      input: { materials: [] },
    })
  })

  it('devolve os erros por linha e por campo', () => {
    const result = validateCostDraft(
      draft({
        lines: [
          { materialId: 'm1', materialName: 'Tecido', baseUnit: 'm', quantityText: '0' },
          { materialId: 'm2', materialName: 'Botão', baseUnit: 'unit', quantityText: '2' },
        ],
        laborText: '',
        machineText: '1,234',
        lossText: '101',
      }),
    )
    expect(result).toEqual({
      ok: false,
      errors: {
        lines: { m1: 'zero' },
        labor: 'required',
        machine: 'too_many_decimals',
        loss: 'above_100',
      },
    })
    expect(hasCostDraftErrors(result.ok ? {} : result.errors)).toBe(true)
  })

  it('quantidade acima de 1.000.000.000 é recusada', () => {
    const result = validateCostDraft(
      draft({
        lines: [{ materialId: 'm1', materialName: 'T', baseUnit: 'm', quantityText: '1000000001' }],
      }),
    )
    expect(result).toEqual({ ok: false, errors: { lines: { m1: 'too_large' } } })
  })

  it('material repetido é recusado', () => {
    const line = { materialId: 'm1', materialName: 'T', baseUnit: 'm', quantityText: '1' }
    expect(validateCostDraft(draft({ lines: [line, line] }))).toEqual({
      ok: false,
      errors: { lines: { m1: 'duplicate' } },
    })
  })
})

describe('linhas', () => {
  it('adiciona ao fim, sem repetir material', () => {
    const base = draft()
    const added = addCostLine(base, { id: 'm2', name: 'Botão', baseUnit: 'unit' })
    expect(added.lines.map((line) => line.materialId)).toEqual(['m1', 'm2'])
    expect(added.lines[1]).toEqual({
      materialId: 'm2',
      materialName: 'Botão',
      baseUnit: 'unit',
      quantityText: '',
    })
    expect(addCostLine(added, { id: 'm2', name: 'Botão', baseUnit: 'unit' })).toBe(added)
  })

  it('remove pelo material', () => {
    expect(removeCostLine(draft(), 'm1').lines).toEqual([])
  })

  it('isCostDraftDirty compara com a ficha carregada', () => {
    const baseline = draftFromCosts(costs())
    expect(isCostDraftDirty(baseline, baseline)).toBe(false)
    expect(isCostDraftDirty({ ...baseline, laborText: '13' }, baseline)).toBe(true)
    expect(isCostDraftDirty(removeCostLine(baseline, 'm1'), baseline)).toBe(true)
  })
})

describe('formatação (só texto)', () => {
  it.each([
    ['41.70', 'R$ 41,70'],
    ['-5.30', '−R$ 5,30'],
    ['-1234.00', '−R$ 1.234,00'],
    ['0.00', 'R$ 0,00'],
  ])('margem %s → %s', (value, text) => {
    expect(formatMargin(value)).toBe(text)
  })

  it.each([
    ['46.38', '46,38%'],
    ['-12.50', '−12,50%'],
    ['10.00', '10,00%'],
  ])('percentual %s → %s', (value, text) => {
    expect(formatPercent(value)).toBe(text)
  })
})
