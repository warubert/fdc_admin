// Apenas para testes: fixtures do domínio de custeio (decimais sempre como texto).
import type { OverheadRate, EffectiveOverheadRate } from '../../domain/overheadRate'
import type {
  AppliedMachineRate,
  AppliedRate,
  ComponentTotals,
  CostEstimate,
  ItemCostLine,
  OperationCostLine,
  OverheadLine,
  ProductCostSummary,
  StandardCost,
  StandardCostSummary,
  VariantCost,
  VariantCostRow,
} from '../../domain/variantCost'

export const VARIANT_ID = '11111111-1111-4111-8111-111111111111'
export const PRODUCT_ID = '3f0c9a4e-8a52-4f63-9a4d-1f2b3c4d5e6f'
export const SPEC_VERSION_ID = '22222222-2222-4222-8222-222222222222'
export const STANDARD_COST_ID = '33333333-3333-4333-8333-333333333333'
export const NEW_STANDARD_COST_ID = '44444444-4444-4444-8444-444444444444'
export const MATERIAL_ID = '55555555-5555-4555-8555-555555555555'
export const PACKAGING_ID = '56565656-5656-4656-8656-565656565656'
export const WORK_CENTER_ID = '66666666-6666-4666-8666-666666666666'
export const MACHINE_ID = '77777777-7777-4777-8777-777777777777'
export const RATE_ID = '88888888-8888-4888-8888-888888888888'
export const OVERHEAD_RATE_ID = '99999999-9999-4999-8999-999999999999'
export const NEW_OVERHEAD_RATE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
export const REFERENCE_DATE = '2026-12-19'

const uuid = (prefix: string, index: number) =>
  `${prefix}0000000-0000-4000-8000-${String(index).padStart(12, '0')}`

export const appliedRate = (overrides: Partial<AppliedRate> = {}): AppliedRate => ({
  rateId: RATE_ID,
  hourlyRate: '20.000000',
  effectiveFrom: '2026-01-01',
  ...overrides,
})

export const appliedMachineRate = (
  overrides: Partial<AppliedMachineRate> = {},
): AppliedMachineRate => ({
  ...appliedRate(),
  depreciationPerHour: '1.000000',
  energyPerHour: '2.000000',
  maintenancePerHour: '0.500000',
  ...overrides,
})

export const itemLine = (overrides: Partial<ItemCostLine> = {}): ItemCostLine => ({
  position: 1,
  materialId: MATERIAL_ID,
  kind: 'direct_material',
  baseQuantity: '1.500000',
  baseUnit: 'm',
  plannedLossPercent: '5.0000',
  grossQuantity: '1.575000',
  averageUnitCost: '10.000000',
  cost: '15.750000',
  ...overrides,
})

export const operationLine = (overrides: Partial<OperationCostLine> = {}): OperationCostLine => ({
  sequence: 10,
  name: 'Corte',
  workCenterId: WORK_CENTER_ID,
  machineId: MACHINE_ID,
  setupMinutes: '5.000000',
  perUnitMinutes: '6.000000',
  laborRate: appliedRate(),
  laborCost: '2.000000',
  machineRate: appliedMachineRate(),
  machineCost: '0.350000',
  ...overrides,
})

export const overheadLine = (overrides: Partial<OverheadLine> = {}): OverheadLine => ({
  directLaborMinutes: '6.000000',
  directLaborHours: '0.100000',
  rate: appliedRate(),
  cost: '1.000000',
  ...overrides,
})

export const totals = (overrides: Partial<ComponentTotals> = {}): ComponentTotals => ({
  directMaterial: '15.750000',
  packaging: '0.000000',
  labor: '2.000000',
  machine: '0.350000',
  overhead: '1.000000',
  total: '19.100000',
  ...overrides,
})

export const completeEstimate = (overrides: Partial<CostEstimate> = {}): CostEstimate => ({
  status: 'complete',
  referenceDate: REFERENCE_DATE,
  specificationVersionId: SPEC_VERSION_ID,
  specificationVersionNumber: 3,
  items: [itemLine()],
  operations: [operationLine()],
  overhead: overheadLine(),
  totals: totals(),
  pendencies: [],
  ...overrides,
})

/** Estimativa incompleta: material sem custo médio e sem taxa de overhead. */
export const incompleteEstimate = (overrides: Partial<CostEstimate> = {}): CostEstimate =>
  completeEstimate({
    status: 'incomplete',
    items: [itemLine({ averageUnitCost: null, cost: null })],
    overhead: overheadLine({ rate: null, cost: null }),
    totals: totals({ directMaterial: null, overhead: null, total: null }),
    pendencies: [
      {
        kind: 'material_without_cost',
        materialId: MATERIAL_ID,
        workCenterId: null,
        machineId: null,
      },
      { kind: 'overhead_rate_missing', materialId: null, workCenterId: null, machineId: null },
    ],
    ...overrides,
  })

export const noSpecificationEstimate = (overrides: Partial<CostEstimate> = {}): CostEstimate => ({
  status: 'no_current_specification',
  referenceDate: REFERENCE_DATE,
  specificationVersionId: null,
  specificationVersionNumber: null,
  items: null,
  operations: null,
  overhead: null,
  totals: null,
  pendencies: [],
  ...overrides,
})

export const standardCostSummary = (
  overrides: Partial<StandardCostSummary> = {},
): StandardCostSummary => ({
  id: STANDARD_COST_ID,
  variantId: VARIANT_ID,
  specificationVersionId: SPEC_VERSION_ID,
  specificationVersionNumber: 3,
  specificationVersionIsCurrent: true,
  isCurrent: true,
  referenceDate: REFERENCE_DATE,
  totalCost: '19.100000',
  createdAt: '2026-12-19T10:00:00Z',
  ...overrides,
})

export const standardCost = (overrides: Partial<StandardCost> = {}): StandardCost => ({
  ...standardCostSummary(),
  items: [itemLine()],
  operations: [operationLine()],
  overhead: overheadLine(),
  totals: totals(),
  ...overrides,
})

/** `count` padrões numerados, do mais recente ao mais antigo (só o primeiro vigente). */
export const standardCostSummaries = (
  count: number,
  variantId = VARIANT_ID,
): StandardCostSummary[] =>
  Array.from({ length: count }, (_, index) =>
    standardCostSummary({
      id: uuid('b', count - index),
      variantId,
      specificationVersionNumber: count - index,
      isCurrent: index === 0,
    }),
  )

/** Variante com estimativa completa, padrão vigente, preço e margens. */
export const variantCost = (overrides: Partial<VariantCost> = {}): VariantCost => ({
  variantId: VARIANT_ID,
  productId: PRODUCT_ID,
  variantStatus: 'active',
  estimate: completeEstimate(),
  currentStandardCost: standardCostSummary(),
  price: { amount: '50.00', currency: 'BRL' },
  estimatedMargin: { amount: '30.90', percent: '61.80' },
  standardMargin: { amount: '30.90', percent: '61.80' },
  ...overrides,
})

export const incompleteVariantCost = (overrides: Partial<VariantCost> = {}): VariantCost =>
  variantCost({
    estimate: incompleteEstimate(),
    currentStandardCost: null,
    estimatedMargin: { amount: null, percent: null },
    standardMargin: { amount: null, percent: null },
    ...overrides,
  })

export const noSpecificationVariantCost = (overrides: Partial<VariantCost> = {}): VariantCost =>
  variantCost({
    estimate: noSpecificationEstimate(),
    currentStandardCost: null,
    price: null,
    estimatedMargin: { amount: null, percent: null },
    standardMargin: { amount: null, percent: null },
    ...overrides,
  })

export const variantCostRow = (overrides: Partial<VariantCostRow> = {}): VariantCostRow => ({
  variantId: VARIANT_ID,
  sku: 'CAM-P',
  variantStatus: 'active',
  estimateStatus: 'complete',
  estimatedCost: '19.100000',
  standardCost: '19.100000',
  price: { amount: '50.00', currency: 'BRL' },
  estimatedMargin: { amount: '30.90', percent: '61.80' },
  standardMargin: { amount: '30.90', percent: '61.80' },
  ...overrides,
})

export const productCostSummary = (
  overrides: Partial<ProductCostSummary> = {},
): ProductCostSummary => ({
  productId: PRODUCT_ID,
  referenceDate: REFERENCE_DATE,
  variants: [variantCostRow()],
  minEstimatedCost: '19.100000',
  maxEstimatedCost: '19.100000',
  minStandardCost: '19.100000',
  maxStandardCost: '19.100000',
  incompleteCount: 0,
  withoutSpecificationCount: 0,
  withoutStandardCount: 0,
  truncated: false,
  ...overrides,
})

export const overheadRate = (overrides: Partial<OverheadRate> = {}): OverheadRate => ({
  id: OVERHEAD_RATE_ID,
  hourlyRate: '12.500000',
  effectiveFrom: '2026-01-01',
  status: 'active',
  createdAt: '2026-01-01T10:00:00Z',
  cancelledAt: null,
  ...overrides,
})

/** `count` taxas ativas com início crescente (1.º dia de cada mês de 2026). */
export const overheadRates = (count: number): OverheadRate[] =>
  Array.from({ length: count }, (_, index) =>
    overheadRate({
      id: uuid('c', index + 1),
      effectiveFrom: `2026-${String((index % 12) + 1).padStart(2, '0')}-01`,
    }),
  )

export const effectiveOverheadRate = (
  rate: OverheadRate | null = overheadRate(),
  date = REFERENCE_DATE,
): EffectiveOverheadRate => ({ date, rate })
