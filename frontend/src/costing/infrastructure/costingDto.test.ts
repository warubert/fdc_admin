import { describe, expect, it } from 'vitest'
import {
  toEffectiveOverheadRate,
  toOverheadRate,
  toOverheadRateList,
  toProductCostSummary,
  toStandardCost,
  toStandardCostList,
  toStandardCostSummary,
  toVariantCost,
} from './costingDto'

const VARIANT = '11111111-1111-4111-8111-111111111111'
const PRODUCT = '22222222-2222-4222-8222-222222222222'
const STANDARD = '33333333-3333-4333-8333-333333333333'
const SPEC = '44444444-4444-4444-8444-444444444444'
const USER = '55555555-5555-4555-8555-555555555555'
const MATERIAL = '66666666-6666-4666-8666-666666666666'
const CENTER = '77777777-7777-4777-8777-777777777777'
const MACHINE = '88888888-8888-4888-8888-888888888888'
const RATE = '99999999-9999-4999-8999-999999999999'

const appliedRate = { rate_id: RATE, hourly_rate: '20.000000', effective_from: '2026-01-01' }
const machineRate = {
  ...appliedRate,
  depreciation_per_hour: '1.000000',
  energy_per_hour: '2.000000',
  maintenance_per_hour: '0.500000',
}
const itemLine = {
  position: 1,
  material_id: MATERIAL,
  kind: 'direct_material',
  base_quantity: '1.500000',
  base_unit: 'm',
  planned_loss_percent: '5.0000',
  gross_quantity: '1.575000',
  average_unit_cost: '10.000000',
  cost: '15.750000',
}
const operationLine = {
  sequence: 10,
  name: 'Corte',
  work_center_id: CENTER,
  machine_id: MACHINE,
  setup_minutes: '5.000000',
  per_unit_minutes: '6.000000',
  labor_rate: appliedRate,
  labor_cost: '2.000000',
  machine_rate: machineRate,
  machine_cost: '0.350000',
}
const overheadLine = {
  direct_labor_minutes: '6.000000',
  direct_labor_hours: '0.100000',
  rate: appliedRate,
  cost: '1.000000',
}
const totals = {
  direct_material: '15.750000',
  packaging: '0.000000',
  labor: '2.000000',
  machine: '0.350000',
  overhead: '1.000000',
  total: '19.100000',
}
const completeEstimate = {
  status: 'complete',
  reference_date: '2026-12-19',
  specification_version_id: SPEC,
  specification_version_number: 3,
  items: [itemLine],
  operations: [operationLine],
  overhead: overheadLine,
  totals,
  pendencies: [],
}
const noSpecEstimate = {
  status: 'no_current_specification',
  reference_date: '2026-12-19',
  specification_version_id: null,
  specification_version_number: null,
  items: null,
  operations: null,
  overhead: null,
  totals: null,
  pendencies: [],
}
const margin = { amount: '30.90', percent: '61.80' }
const noMargin = { amount: null, percent: null }
const standardSummary = {
  id: STANDARD,
  variant_id: VARIANT,
  specification_version_id: SPEC,
  specification_version_number: 3,
  specification_version_is_current: true,
  is_current: true,
  reference_date: '2026-12-19',
  total_cost: '19.100000',
  created_by_user_id: USER,
  created_at: '2026-12-19T10:00:00Z',
}
const standardSummaryValue = {
  id: STANDARD,
  variantId: VARIANT,
  specificationVersionId: SPEC,
  specificationVersionNumber: 3,
  specificationVersionIsCurrent: true,
  isCurrent: true,
  referenceDate: '2026-12-19',
  totalCost: '19.100000',
  createdAt: '2026-12-19T10:00:00Z',
}
const variantCostDto = {
  variant_id: VARIANT,
  product_id: PRODUCT,
  variant_status: 'active',
  estimate: completeEstimate,
  current_standard_cost: standardSummary,
  price: { amount: '50.00', currency: 'BRL' },
  estimated_margin: margin,
  standard_margin: margin,
}

describe('toVariantCost', () => {
  it('converte snake para camel, preserva nulos e descarta autores', () => {
    const value = toVariantCost(variantCostDto, VARIANT)
    expect(value).toMatchObject({
      variantId: VARIANT,
      productId: PRODUCT,
      variantStatus: 'active',
      price: { amount: '50.00', currency: 'BRL' },
      estimatedMargin: { amount: '30.90', percent: '61.80' },
      currentStandardCost: standardSummaryValue,
    })
    expect(value?.estimate).toMatchObject({
      status: 'complete',
      referenceDate: '2026-12-19',
      specificationVersionId: SPEC,
      specificationVersionNumber: 3,
      pendencies: [],
      totals: { directMaterial: '15.750000', total: '19.100000' },
      overhead: { directLaborHours: '0.100000', cost: '1.000000' },
    })
    expect(value?.estimate.items?.[0]).toMatchObject({
      materialId: MATERIAL,
      kind: 'direct_material',
      baseUnit: 'm',
      grossQuantity: '1.575000',
      averageUnitCost: '10.000000',
    })
    expect(value?.estimate.operations?.[0]).toMatchObject({
      workCenterId: CENTER,
      machineId: MACHINE,
      perUnitMinutes: '6.000000',
      laborRate: { rateId: RATE, hourlyRate: '20.000000', effectiveFrom: '2026-01-01' },
      machineRate: { depreciationPerHour: '1.000000', energyPerHour: '2.000000' },
    })
    expect(JSON.stringify(value)).not.toContain(USER)
  })

  it('sem ficha vigente: nulos preservados', () => {
    const value = toVariantCost(
      {
        ...variantCostDto,
        estimate: noSpecEstimate,
        current_standard_cost: null,
        price: null,
        estimated_margin: noMargin,
        standard_margin: noMargin,
      },
      VARIANT,
    )
    expect(value).toMatchObject({
      currentStandardCost: null,
      price: null,
      estimatedMargin: noMargin,
      estimate: { items: null, operations: null, overhead: null, totals: null },
    })
  })

  it('incompleta: custos nulos e pendências na ordem da API', () => {
    const pendencies = [
      { kind: 'material_without_cost', material_id: MATERIAL },
      { kind: 'machine_rate_missing', work_center_id: CENTER, machine_id: MACHINE },
      { kind: 'overhead_rate_missing' },
    ]
    const value = toVariantCost(
      {
        ...variantCostDto,
        estimate: {
          ...completeEstimate,
          status: 'incomplete',
          items: [{ ...itemLine, average_unit_cost: null, cost: null }],
          operations: [{ ...operationLine, machine_rate: null, machine_cost: null }],
          overhead: { ...overheadLine, rate: null, cost: null },
          totals: { ...totals, direct_material: null, total: null },
          pendencies,
        },
      },
      VARIANT,
    )
    expect(value?.estimate.items?.[0]).toMatchObject({ averageUnitCost: null, cost: null })
    expect(value?.estimate.totals?.total).toBeNull()
    expect(value?.estimate.pendencies).toEqual([
      { kind: 'material_without_cost', materialId: MATERIAL, workCenterId: null, machineId: null },
      {
        kind: 'machine_rate_missing',
        materialId: null,
        workCenterId: CENTER,
        machineId: MACHINE,
      },
      { kind: 'overhead_rate_missing', materialId: null, workCenterId: null, machineId: null },
    ])
  })

  it('aceita margem negativa', () => {
    const negative = { amount: '-5.00', percent: '-10.00' }
    expect(
      toVariantCost({ ...variantCostDto, estimated_margin: negative }, VARIANT)?.estimatedMargin,
    ).toEqual(negative)
  })

  it('variant_id divergente → null', () => {
    expect(toVariantCost(variantCostDto, PRODUCT)).toBeNull()
  })

  it.each([
    [
      'decimal inválido no total',
      { ...variantCostDto, estimate: { ...completeEstimate, totals: { ...totals, total: '1,5' } } },
    ],
    ['decimal vazio', { ...variantCostDto, price: { amount: '', currency: 'BRL' } }],
    ['moeda diferente', { ...variantCostDto, price: { amount: '1.00', currency: 'USD' } }],
    [
      'status de estimativa inválido',
      { ...variantCostDto, estimate: { ...completeEstimate, status: 'x' } },
    ],
    [
      'tipo de pendência inválido',
      { ...variantCostDto, estimate: { ...completeEstimate, pendencies: [{ kind: 'x' }] } },
    ],
    [
      'unidade inválida',
      {
        ...variantCostDto,
        estimate: { ...completeEstimate, items: [{ ...itemLine, base_unit: 'x' }] },
      },
    ],
    [
      'posição não inteira',
      {
        ...variantCostDto,
        estimate: { ...completeEstimate, items: [{ ...itemLine, position: 1.5 }] },
      },
    ],
    ['sem estimate', { ...variantCostDto, estimate: undefined }],
    ['não é objeto', 'texto'],
    ['null', null],
  ])('%s → null', (_, value) => {
    expect(toVariantCost(value, VARIANT)).toBeNull()
  })
})

describe('padrão: resumo e completo', () => {
  it('resumo sem autor', () => {
    expect(toStandardCostSummary(standardSummary)).toEqual(standardSummaryValue)
  })

  it('resumo com variante divergente → null', () => {
    expect(toStandardCostSummary(standardSummary, PRODUCT)).toBeNull()
  })

  it('lista de resumos é array simples; item inválido anula a lista', () => {
    expect(toStandardCostList([standardSummary], VARIANT)).toEqual([standardSummaryValue])
    expect(toStandardCostList([], VARIANT)).toEqual([])
    expect(toStandardCostList({ items: [] }, VARIANT)).toBeNull()
    expect(toStandardCostList([{ ...standardSummary, total_cost: 'x' }], VARIANT)).toBeNull()
    expect(toStandardCostList([standardSummary], PRODUCT)).toBeNull()
  })

  it('completo: resumo + composição', () => {
    const value = toStandardCost({
      ...standardSummary,
      items: [itemLine],
      operations: [operationLine],
      overhead: overheadLine,
      totals,
    })
    expect(value).toMatchObject({ ...standardSummaryValue, totals: { total: '19.100000' } })
    expect(value?.items).toHaveLength(1)
    expect(value?.operations).toHaveLength(1)
    expect(JSON.stringify(value)).not.toContain(USER)
  })

  it.each([
    ['sem itens', { items: null }],
    ['sem overhead', { overhead: null }],
    ['sem totais', { totals: null }],
  ])('completo %s → null', (_, patch) => {
    expect(
      toStandardCost({
        ...standardSummary,
        items: [itemLine],
        operations: [operationLine],
        overhead: overheadLine,
        totals,
        ...patch,
      }),
    ).toBeNull()
  })
})

describe('toProductCostSummary', () => {
  const row = {
    variant_id: VARIANT,
    sku: 'CAM-P',
    variant_status: 'active',
    estimate_status: 'complete',
    estimated_cost: '19.100000',
    standard_cost: null,
    price: { amount: '50.00', currency: 'BRL' },
    estimated_margin: margin,
    standard_margin: noMargin,
  }
  const dto = {
    product_id: PRODUCT,
    reference_date: '2026-12-19',
    variants: [row],
    min_estimated_cost: '19.100000',
    max_estimated_cost: '19.100000',
    min_standard_cost: null,
    max_standard_cost: null,
    incomplete_count: 0,
    without_specification_count: 1,
    without_standard_count: 2,
    truncated: false,
  }

  it('converte e preserva nulos', () => {
    expect(toProductCostSummary(dto, PRODUCT)).toEqual({
      productId: PRODUCT,
      referenceDate: '2026-12-19',
      variants: [
        {
          variantId: VARIANT,
          sku: 'CAM-P',
          variantStatus: 'active',
          estimateStatus: 'complete',
          estimatedCost: '19.100000',
          standardCost: null,
          price: { amount: '50.00', currency: 'BRL' },
          estimatedMargin: margin,
          standardMargin: noMargin,
        },
      ],
      minEstimatedCost: '19.100000',
      maxEstimatedCost: '19.100000',
      minStandardCost: null,
      maxStandardCost: null,
      incompleteCount: 0,
      withoutSpecificationCount: 1,
      withoutStandardCount: 2,
      truncated: false,
    })
  })

  it.each([
    ['produto divergente', { ...dto, product_id: VARIANT }],
    ['truncated ausente', { ...dto, truncated: undefined }],
    ['contagem não inteira', { ...dto, incomplete_count: 1.5 }],
    ['custo mínimo inválido', { ...dto, min_estimated_cost: 'abc' }],
    ['linha inválida', { ...dto, variants: [{ ...row, sku: 5 }] }],
  ])('%s → null', (_, value) => {
    expect(toProductCostSummary(value, PRODUCT)).toBeNull()
  })
})

describe('taxa de overhead', () => {
  const rateDto = {
    id: RATE,
    hourly_rate: '12.500000',
    effective_from: '2026-12-20',
    status: 'active',
    created_by_user_id: USER,
    created_at: '2026-12-19T10:00:00Z',
    cancelled_by_user_id: null,
    cancelled_at: null,
  }
  const rateValue = {
    id: RATE,
    hourlyRate: '12.500000',
    effectiveFrom: '2026-12-20',
    status: 'active',
    createdAt: '2026-12-19T10:00:00Z',
    cancelledAt: null,
  }

  it('converte e descarta autores', () => {
    const value = toOverheadRate(rateDto)
    expect(value).toEqual(rateValue)
    expect(JSON.stringify(value)).not.toContain(USER)
  })

  it('cancelada guarda o instante do cancelamento', () => {
    expect(
      toOverheadRate({
        ...rateDto,
        status: 'cancelled',
        cancelled_by_user_id: USER,
        cancelled_at: '2026-12-19T11:00:00Z',
      }),
    ).toEqual({ ...rateValue, status: 'cancelled', cancelledAt: '2026-12-19T11:00:00Z' })
  })

  it.each([
    ['taxa inválida', { ...rateDto, hourly_rate: '1,5' }],
    ['status inválido', { ...rateDto, status: 'x' }],
    ['data inválida', { ...rateDto, effective_from: 'ontem' }],
    ['instante inválido', { ...rateDto, created_at: 'x' }],
  ])('%s → null', (_, value) => {
    expect(toOverheadRate(value)).toBeNull()
  })

  it('lista é array simples', () => {
    expect(toOverheadRateList([rateDto])).toEqual([rateValue])
    expect(toOverheadRateList({})).toBeNull()
    expect(toOverheadRateList([{ ...rateDto, id: 1 }])).toBeNull()
  })

  it('vigente com e sem taxa', () => {
    expect(toEffectiveOverheadRate({ date: '2026-12-19', rate: rateDto })).toEqual({
      date: '2026-12-19',
      rate: rateValue,
    })
    expect(toEffectiveOverheadRate({ date: '2026-12-19', rate: null })).toEqual({
      date: '2026-12-19',
      rate: null,
    })
    expect(toEffectiveOverheadRate({ date: 'x', rate: null })).toBeNull()
    expect(toEffectiveOverheadRate({ date: '2026-12-19' })).toBeNull()
  })
})
