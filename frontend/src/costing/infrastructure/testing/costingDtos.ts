// Apenas para testes: corpos de resposta da API de custeio (formato do contrato, snake case).
export const VARIANT = '11111111-1111-4111-8111-111111111111'
export const PRODUCT = '22222222-2222-4222-8222-222222222222'
export const STANDARD = '33333333-3333-4333-8333-333333333333'
export const SPEC = '44444444-4444-4444-8444-444444444444'
export const USER = '55555555-5555-4555-8555-555555555555'
export const RATE = '99999999-9999-4999-8999-999999999999'

export const noSpecEstimateDto = {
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

const noMargin = { amount: null, percent: null }

export const variantCostDto = {
  variant_id: VARIANT,
  product_id: PRODUCT,
  variant_status: 'active',
  estimate: noSpecEstimateDto,
  current_standard_cost: null,
  price: null,
  estimated_margin: noMargin,
  standard_margin: noMargin,
}

export const standardSummaryDto = {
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

export const standardCostDto = {
  ...standardSummaryDto,
  items: [],
  operations: [],
  overhead: { direct_labor_minutes: '0', direct_labor_hours: '0', rate: null, cost: '0' },
  totals: {
    direct_material: '0',
    packaging: '0',
    labor: '0',
    machine: '0',
    overhead: '0',
    total: '19.100000',
  },
}

export const productSummaryDto = {
  product_id: PRODUCT,
  reference_date: '2026-12-19',
  variants: [],
  min_estimated_cost: null,
  max_estimated_cost: null,
  min_standard_cost: null,
  max_standard_cost: null,
  incomplete_count: 0,
  without_specification_count: 0,
  without_standard_count: 0,
  truncated: false,
}

export const overheadRateDto = {
  id: RATE,
  hourly_rate: '12.500000',
  effective_from: '2026-12-20',
  status: 'active',
  created_by_user_id: USER,
  created_at: '2026-12-19T10:00:00Z',
  cancelled_by_user_id: null,
  cancelled_at: null,
}
