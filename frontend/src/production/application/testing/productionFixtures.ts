// Apenas para testes: fixtures de domínio de produção.
import type {
  AvailabilityLine,
  Order,
  OrderAvailability,
  OrderOperation,
  OrderSummary,
  PlannedMaterial,
  Reservation,
} from '../../domain/productionOrder'
import type {
  LaborEntry,
  MachineEntry,
  MaterialConsumption,
  MaterialLoss,
  MaterialUsageLine,
  ProductionOutput,
  ProductionRecord,
  RecordKind,
  ScrapEntry,
} from '../../domain/productionRecord'

export {
  EMPLOYEE_ID,
  ENTRY_ID,
  MACHINE_ID,
  MATERIAL_ID,
  OPERATION_ID,
  ORDER_ID,
  SPEC_ID,
  VARIANT_ID,
  WORK_CENTER_ID,
} from '../../infrastructure/testing/rawProduction'
import {
  EMPLOYEE_ID,
  ENTRY_ID,
  MACHINE_ID,
  MATERIAL_ID,
  OPERATION_ID,
  ORDER_ID,
  SPEC_ID,
  VARIANT_ID,
  WORK_CENTER_ID,
} from '../../infrastructure/testing/rawProduction'

export const OTHER_ORDER_ID = '0a1b2c3d-0000-4000-8000-000000000002'
export const OTHER_MATERIAL_ID = '66666666-6666-4666-8666-666666666666'
export const OTHER_OPERATION_ID = '0a1b2c3d-0000-4000-8000-0000000000b2'

export function orderSummary(overrides: Partial<OrderSummary> = {}): OrderSummary {
  return {
    id: ORDER_ID,
    number: 7,
    variantId: VARIANT_ID,
    quantity: 10,
    dueDate: '2026-12-31',
    status: 'draft',
    specificationVersionId: SPEC_ID,
    specificationVersionNumber: 3,
    createdAt: '2026-12-20T12:00:00Z',
    ...overrides,
  }
}

export const plannedMaterial = (overrides: Partial<PlannedMaterial> = {}): PlannedMaterial => ({
  position: 1,
  materialId: MATERIAL_ID,
  kind: 'direct_material',
  baseQuantity: '1.5',
  baseUnit: 'm',
  plannedLossPercent: '5',
  requiredQuantity: '15.75',
  ...overrides,
})

export const orderOperation = (overrides: Partial<OrderOperation> = {}): OrderOperation => ({
  id: OPERATION_ID,
  sequence: 1,
  name: 'Corte',
  workCenterId: WORK_CENTER_ID,
  machineId: null,
  setupMinutes: '10',
  perUnitMinutes: '2.5',
  plannedMinutes: '35',
  status: 'pending',
  startedAt: null,
  completedAt: null,
  statusChangedAt: null,
  ...overrides,
})

export const reservation = (overrides: Partial<Reservation> = {}): Reservation => ({
  id: '0a1b2c3d-0000-4000-8000-0000000000d1',
  materialId: MATERIAL_ID,
  quantity: '15.75',
  consumedQuantity: '0',
  status: 'active',
  createdAt: '2026-12-20T13:00:00Z',
  releasedAt: null,
  ...overrides,
})

/** Ordem em rascunho (sem materiais nem operações); use `plannedOrder()` para a planejada. */
export function order(overrides: Partial<Order> = {}): Order {
  return {
    ...orderSummary(),
    note: null,
    revision: 1,
    hasStandardCost: true,
    materials: [],
    operations: [],
    reservations: [],
    plannedAt: null,
    releasedAt: null,
    cancelled: null,
    startedAt: null,
    pauses: [],
    goodQuantity: 0,
    scrapQuantity: 0,
    completedAt: null,
    completionReason: null,
    closedAt: null,
    closingNote: null,
    ...overrides,
  }
}

export const plannedOrder = (overrides: Partial<Order> = {}): Order =>
  order({
    status: 'planned',
    plannedAt: '2026-12-20T12:30:00Z',
    materials: [plannedMaterial()],
    operations: [orderOperation()],
    ...overrides,
  })

/** Ordem em produção com uma operação iniciada e uma pendente. */
export const inProgressOrder = (overrides: Partial<Order> = {}): Order =>
  plannedOrder({
    status: 'in_progress',
    releasedAt: '2026-12-20T13:00:00Z',
    startedAt: '2026-12-21T09:00:00Z',
    reservations: [reservation()],
    operations: [
      orderOperation({ status: 'in_progress', startedAt: '2026-12-21T09:30:00Z' }),
      orderOperation({ id: OTHER_OPERATION_ID, sequence: 2, name: 'Costura' }),
    ],
    ...overrides,
  })

export const availabilityLine = (overrides: Partial<AvailabilityLine> = {}): AvailabilityLine => ({
  materialId: MATERIAL_ID,
  requiredQuantity: '15.75',
  onHand: '10',
  reservedByOthers: '12',
  reservedForOrder: '0',
  availableForOrder: '-2',
  shortage: '17.75',
  ...overrides,
})

export const availability = (overrides: Partial<OrderAvailability> = {}): OrderAvailability => ({
  releasable: false,
  materials: [availabilityLine()],
  ...overrides,
})

const base = { id: ENTRY_ID, recordedAt: '2026-12-21T11:00:00Z', reversal: null }

export const consumption = (overrides: Partial<MaterialConsumption> = {}): MaterialConsumption => ({
  kind: 'consumption',
  ...base,
  materialId: MATERIAL_ID,
  quantity: '100',
  unitCode: 'cm',
  baseQuantity: '1',
  fromReservationQuantity: '0.5',
  overPlannedQuantity: '0.5',
  reason: 'Sobra',
  isRework: false,
  ...overrides,
})
export const loss = (overrides: Partial<MaterialLoss> = {}): MaterialLoss => ({
  kind: 'loss',
  ...base,
  materialId: MATERIAL_ID,
  quantity: '2',
  unitCode: 'm',
  baseQuantity: '2',
  reason: 'Rasgou',
  ...overrides,
})
export const labor = (overrides: Partial<LaborEntry> = {}): LaborEntry => ({
  kind: 'labor',
  ...base,
  operationId: OPERATION_ID,
  employeeId: EMPLOYEE_ID,
  workCenterId: WORK_CENTER_ID,
  hours: '1.5',
  workDate: '2026-12-21',
  isRework: false,
  hasRate: true,
  ...overrides,
})
export const machineEntry = (overrides: Partial<MachineEntry> = {}): MachineEntry => ({
  kind: 'machine',
  ...base,
  operationId: OPERATION_ID,
  machineId: MACHINE_ID,
  workCenterId: WORK_CENTER_ID,
  hours: '2',
  workDate: '2026-12-21',
  isRework: false,
  hasRate: true,
  ...overrides,
})
export const scrap = (overrides: Partial<ScrapEntry> = {}): ScrapEntry => ({
  kind: 'scrap',
  ...base,
  operationId: null,
  quantity: 1,
  reason: 'Defeito',
  ...overrides,
})

export const recordOf = (kind: RecordKind, overrides: object = {}): ProductionRecord => {
  const make = { consumption, loss, labor, machine: machineEntry, scrap }[kind] as (
    o: object,
  ) => ProductionRecord
  return make(overrides)
}

export const output = (overrides: Partial<ProductionOutput> = {}): ProductionOutput => ({
  id: ENTRY_ID,
  quantity: 4,
  recordedAt: '2026-12-22T09:00:00Z',
  reversal: null,
  ...overrides,
})

export const usageLine = (overrides: Partial<MaterialUsageLine> = {}): MaterialUsageLine => ({
  materialId: MATERIAL_ID,
  inSnapshot: true,
  baseUnitCode: 'm',
  requiredQuantity: '15.75',
  reservedQuantity: '15.75',
  consumedFromReservation: '1',
  remainingReserved: '14.75',
  overPlannedConsumed: '0',
  lostQuantity: '2',
  ...overrides,
})

const uuid = (prefix: string, index: number) =>
  `${prefix}0000000-0000-4000-8000-${String(index).padStart(12, '0')}`

/** `count` ordens em ordem de número, para paginação. */
export const orderSummaries = (count: number): OrderSummary[] =>
  Array.from({ length: count }, (_, index) =>
    orderSummary({ id: uuid('e', index + 1), number: index + 1 }),
  )
