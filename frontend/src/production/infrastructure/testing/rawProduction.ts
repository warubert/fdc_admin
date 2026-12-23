// Apenas para testes: respostas brutas (formato da API) de produção.
export const ORDER_ID = '0a1b2c3d-0000-4000-8000-000000000001'
export const VARIANT_ID = '8d0e7c4a-1b2f-4c3d-9e8f-0a1b2c3d4e5f'
export const SPEC_ID = '0a1b2c3d-0000-4000-8000-0000000000aa'
export const MATERIAL_ID = '11111111-1111-4111-8111-111111111111'
export const OPERATION_ID = '0a1b2c3d-0000-4000-8000-0000000000bb'
export const WORK_CENTER_ID = '0a1b2c3d-0000-4000-8000-0000000000cc'
export const MACHINE_ID = '0a1b2c3d-0000-4000-8000-0000000000dd'
export const EMPLOYEE_ID = '0a1b2c3d-0000-4000-8000-0000000000ee'
export const USER_ID = 'aaaaaaaa-0000-4000-8000-000000000001'
export const ENTRY_ID = '0a1b2c3d-0000-4000-8000-0000000000ff'

export const rawSummary = (overrides: Record<string, unknown> = {}) => ({
  id: ORDER_ID,
  number: 7,
  variant_id: VARIANT_ID,
  quantity: 10,
  due_date: '2026-12-31',
  status: 'draft',
  specification_version_id: SPEC_ID,
  specification_version_number: 3,
  created_at: '2026-12-20T12:00:00Z',
  ...overrides,
})

export const rawOrder = (overrides: Record<string, unknown> = {}) => ({
  ...rawSummary(),
  note: 'Urgente',
  revision: 2,
  standard_cost_id: '0a1b2c3d-0000-4000-8000-0000000000c1',
  materials: [
    {
      position: 1,
      material_id: MATERIAL_ID,
      kind: 'direct_material',
      base_quantity: '1.5',
      base_unit: 'm',
      planned_loss_percent: '5',
      required_quantity: '15.75',
    },
  ],
  operations: [
    {
      id: OPERATION_ID,
      sequence: 1,
      name: 'Corte',
      work_center_id: WORK_CENTER_ID,
      machine_id: null,
      setup_minutes: '10',
      per_unit_minutes: '2.5',
      planned_minutes: '35',
      status: 'pending',
      started_at: null,
      completed_at: null,
      status_changed_at: null,
    },
  ],
  reservations: [
    {
      id: '0a1b2c3d-0000-4000-8000-0000000000d1',
      material_id: MATERIAL_ID,
      quantity: '15.75',
      consumed_quantity: '0',
      status: 'active',
      created_at: '2026-12-20T13:00:00Z',
      released_at: null,
    },
  ],
  created_by: { user_id: USER_ID, at: '2026-12-20T12:00:00Z' },
  planned: { user_id: USER_ID, at: '2026-12-20T12:30:00Z' },
  released: null,
  cancelled: null,
  started_at: null,
  started_by_user_id: null,
  pauses: [
    {
      paused_at: '2026-12-21T10:00:00Z',
      paused_by_user_id: USER_ID,
      reason: 'Falta de linha',
      resumed_at: null,
      resumed_by_user_id: null,
    },
  ],
  good_quantity: 0,
  scrap_quantity: 0,
  completed_at: null,
  completed_by_user_id: null,
  completion_reason: null,
  closed_at: null,
  closed_by_user_id: null,
  closing_note: null,
  ...overrides,
})

export const rawAvailability = (overrides: Record<string, unknown> = {}) => ({
  order_id: ORDER_ID,
  status: 'planned',
  releasable: false,
  materials: [
    {
      material_id: MATERIAL_ID,
      required_quantity: '15.75',
      on_hand: '10',
      reserved_by_others: '12',
      reserved_for_order: '0',
      available_for_order: '-2',
      shortage: '17.75',
    },
  ],
  ...overrides,
})

const base = (overrides: Record<string, unknown> = {}) => ({
  id: ENTRY_ID,
  order_id: ORDER_ID,
  recorded_at: '2026-12-21T11:00:00Z',
  recorded_by_user_id: USER_ID,
  reversed: false,
  reversed_at: null,
  reversed_by_user_id: null,
  reversal_reason: null,
  ...overrides,
})

export const rawConsumption = (overrides: Record<string, unknown> = {}) =>
  base({
    material_id: MATERIAL_ID,
    quantity: '100',
    unit_code: 'cm',
    base_quantity: '1',
    from_reservation_quantity: '0.5',
    over_planned_quantity: '0.5',
    reason: 'Sobra',
    is_rework: false,
    movement_id: 'm1',
    return_movement_id: null,
    ...overrides,
  })

export const rawLoss = (overrides: Record<string, unknown> = {}) =>
  base({
    material_id: MATERIAL_ID,
    quantity: '2',
    unit_code: 'm',
    base_quantity: '2',
    reason: 'Rasgou',
    movement_id: 'm2',
    return_movement_id: null,
    ...overrides,
  })

export const rawLabor = (overrides: Record<string, unknown> = {}) =>
  base({
    operation_id: OPERATION_ID,
    employee_id: EMPLOYEE_ID,
    work_center_id: WORK_CENTER_ID,
    hours: '1.5',
    work_date: '2026-12-21',
    is_rework: false,
    has_rate: true,
    ...overrides,
  })

export const rawMachine = (overrides: Record<string, unknown> = {}) =>
  base({
    operation_id: OPERATION_ID,
    machine_id: MACHINE_ID,
    work_center_id: WORK_CENTER_ID,
    hours: '2',
    work_date: '2026-12-21',
    is_rework: true,
    has_rate: false,
    ...overrides,
  })

export const rawScrap = (overrides: Record<string, unknown> = {}) =>
  base({ operation_id: null, quantity: 1, reason: 'Defeito', ...overrides })

export const rawOutput = (overrides: Record<string, unknown> = {}) => ({
  id: ENTRY_ID,
  order_id: ORDER_ID,
  variant_id: VARIANT_ID,
  quantity: 4,
  movement_id: 'm3',
  recorded_by_user_id: USER_ID,
  recorded_at: '2026-12-22T09:00:00Z',
  reversal: null,
  ...overrides,
})

export const rawUsage = (overrides: Record<string, unknown> = {}) => ({
  material_id: MATERIAL_ID,
  in_snapshot: true,
  base_unit_code: 'm',
  required_quantity: '15.75',
  reserved_quantity: '15.75',
  consumed_from_reservation: '1',
  remaining_reserved: '14.75',
  over_planned_consumed: '0',
  lost_quantity: '2',
  ...overrides,
})
