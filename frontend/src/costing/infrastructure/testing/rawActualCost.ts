// Apenas para testes: respostas brutas (formato da API) do custo real e dos relatórios.
export const ORDER = '0a1b2c3d-0000-4000-8000-000000000001'
export const OTHER_ORDER = '0a1b2c3d-0000-4000-8000-000000000002'
export const VARIANT = '11111111-1111-4111-8111-111111111111'
export const PRODUCT = '22222222-2222-4222-8222-222222222222'
export const STANDARD = '33333333-3333-4333-8333-333333333333'
export const SOURCE = '0a1b2c3d-0000-4000-8000-0000000000a1'
export const REFERENCE = '55555555-5555-4555-8555-555555555555'
export const MOVEMENT = 'aaaaaaaa-0000-4000-8000-000000000001'
export const RATE = '88888888-8888-4888-8888-888888888888'

export const rawComponents = (overrides: Record<string, unknown> = {}) => ({
  direct_material: '40.000000',
  packaging: '5.000000',
  material_loss: '0.000000',
  labor: '30.000000',
  machine: '2.500000',
  overhead: '9.587500',
  total: '87.087500',
  ...overrides,
})

export const rawCostLine = (overrides: Record<string, unknown> = {}) => ({
  component: 'direct_material',
  source_kind: 'material_consumption',
  source_id: SOURCE,
  material_id: REFERENCE,
  movement_id: MOVEMENT,
  base_quantity: '1.500000',
  over_planned_quantity: null,
  employee_id: null,
  machine_id: null,
  hours: null,
  work_date: '2026-12-20',
  rate_id: RATE,
  rate: '26.666667',
  is_rework: false,
  value: '40.000000',
  ...overrides,
})

export const rawIssue = (overrides: Record<string, unknown> = {}) => ({
  code: 'labor_rate_missing',
  source_id: SOURCE,
  reference_id: REFERENCE,
  work_date: '2026-12-20',
  ...overrides,
})

export const rawActualCost = (overrides: Record<string, unknown> = {}) => ({
  order_id: ORDER,
  order_number: 7,
  variant_id: VARIANT,
  status: 'in_progress',
  is_provisional: true,
  is_complete: true,
  good_quantity: 8,
  scrap_quantity: 1,
  components: rawComponents(),
  unit_cost: '10.885938',
  rework_cost: '0.000000',
  frozen_at: null,
  lines: [rawCostLine()],
  issues: [],
  ...overrides,
})

export const rawVariance = (overrides: Record<string, unknown> = {}) => ({
  order_id: ORDER,
  standard_cost_id: STANDARD,
  is_provisional: true,
  good_quantity: 8,
  standard_unit: rawComponents(),
  standard: rawComponents(),
  actual: rawComponents(),
  variance: rawComponents({ total: '-1.500000' }),
  variance_percent: rawComponents({ material_loss: null }),
  planned_setup_minutes: '15.000000',
  rework_cost: null,
  ...overrides,
})

export const rawOrderReportRow = (overrides: Record<string, unknown> = {}) => ({
  order_id: ORDER,
  order_number: 7,
  variant_id: VARIANT,
  sku: 'CAM-P-AZUL',
  product_id: PRODUCT,
  product_name: 'Camiseta básica',
  closed_at: '2026-12-20T15:00:00Z',
  good_quantity: 8,
  scrap_quantity: 1,
  is_complete: true,
  actual_total: '87.087500',
  unit_cost: '10.885938',
  standard_total: '80.000000',
  variance_total: '7.087500',
  ...overrides,
})

export const rawVariantReportRow = (overrides: Record<string, unknown> = {}) => ({
  variant_id: VARIANT,
  sku: 'CAM-P-AZUL',
  product_id: PRODUCT,
  product_name: 'Camiseta básica',
  orders: 3,
  incomplete_orders: 1,
  good_quantity: 20,
  actual_total: '200.000000',
  average_unit_cost: '10.000000',
  current_standard_unit_cost: null,
  variance_total: '-4.000000',
  ...overrides,
})

export const rawPage = (items: unknown[], overrides: Record<string, unknown> = {}) => ({
  items,
  limit: 50,
  offset: 0,
  total: items.length,
  ...overrides,
})
