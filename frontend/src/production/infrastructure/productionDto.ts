// Validação e tradução das respostas de produção (contracts/production-gateway.md). Qualquer
// violação do contrato devolve `null`: a resposta inteira vira `unexpected`, nunca uma exibição
// parcial. Ids de usuário e de movimento são validados quando preciso e descartados.
import { isDecimalText } from '../../materialStock/domain/decimalText'
import { isRecord } from './productionHttp'
import {
  OPERATION_STATUSES,
  ORDER_STATUSES,
  type AvailabilityLine,
  type MaterialKind,
  type Order,
  type OrderAvailability,
  type OrderOperation,
  type OrderPause,
  type OrderStatus,
  type OrderSummary,
  type OperationStatus,
  type PlannedMaterial,
  type Reservation,
} from '../domain/productionOrder'
import type {
  LaborEntry,
  MachineEntry,
  MaterialConsumption,
  MaterialLoss,
  MaterialUsageLine,
  ProductionOutput,
  ProductionRecord,
  RecordKind,
  Reversal,
  ScrapEntry,
} from '../domain/productionRecord'

const isText = (value: unknown): value is string => typeof value === 'string' && value !== ''
const isInstant = (value: unknown): value is string =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value))
const isNullableInstant = (value: unknown): value is string | null =>
  value === null || isInstant(value)
const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0
const isDecimal = (value: unknown): value is string => isDecimalText(value, 'free')
const isNullableText = (value: unknown): value is string | null =>
  value === null || typeof value === 'string'

const isOrderStatus = (value: unknown): value is OrderStatus =>
  (ORDER_STATUSES as readonly unknown[]).includes(value)
const isOperationStatus = (value: unknown): value is OperationStatus =>
  (OPERATION_STATUSES as readonly unknown[]).includes(value)

/** Lista de itens convertidos; qualquer item inválido invalida a lista. */
function mapAll<T>(value: unknown, convert: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(value)) return null
  const items: T[] = []
  for (const raw of value) {
    const item = convert(raw)
    if (item === null) return null
    items.push(item)
  }
  return items
}

export function toOrderSummary(value: unknown): OrderSummary | null {
  if (
    !isRecord(value) ||
    !isText(value.id) ||
    !isCount(value.number) ||
    !isText(value.variant_id) ||
    !isCount(value.quantity) ||
    !(value.due_date === null || isText(value.due_date)) ||
    !isOrderStatus(value.status) ||
    !isText(value.specification_version_id) ||
    !isCount(value.specification_version_number) ||
    !isInstant(value.created_at)
  ) {
    return null
  }
  return {
    id: value.id,
    number: value.number,
    variantId: value.variant_id,
    quantity: value.quantity,
    dueDate: value.due_date,
    status: value.status,
    specificationVersionId: value.specification_version_id,
    specificationVersionNumber: value.specification_version_number,
    createdAt: value.created_at,
  }
}

export const toOrderSummaryList = (value: unknown): OrderSummary[] | null =>
  mapAll(value, toOrderSummary)

function toMaterial(value: unknown): PlannedMaterial | null {
  if (
    !isRecord(value) ||
    !isCount(value.position) ||
    !isText(value.material_id) ||
    !(value.kind === 'direct_material' || value.kind === 'packaging') ||
    !isDecimal(value.base_quantity) ||
    !isText(value.base_unit) ||
    !isDecimal(value.planned_loss_percent) ||
    !isDecimal(value.required_quantity)
  ) {
    return null
  }
  return {
    position: value.position,
    materialId: value.material_id,
    kind: value.kind as MaterialKind,
    baseQuantity: value.base_quantity,
    baseUnit: value.base_unit,
    plannedLossPercent: value.planned_loss_percent,
    requiredQuantity: value.required_quantity,
  }
}

function toPlannedOperation(value: unknown): OrderOperation | null {
  if (
    !isRecord(value) ||
    !isText(value.id) ||
    !isCount(value.sequence) ||
    !isText(value.name) ||
    !isText(value.work_center_id) ||
    !(value.machine_id === null || isText(value.machine_id)) ||
    !isDecimal(value.setup_minutes) ||
    !isDecimal(value.per_unit_minutes) ||
    !isDecimal(value.planned_minutes) ||
    !isOperationStatus(value.status) ||
    !isNullableInstant(value.started_at) ||
    !isNullableInstant(value.completed_at) ||
    !isNullableInstant(value.status_changed_at)
  ) {
    return null
  }
  return {
    id: value.id,
    sequence: value.sequence,
    name: value.name,
    workCenterId: value.work_center_id,
    machineId: value.machine_id,
    setupMinutes: value.setup_minutes,
    perUnitMinutes: value.per_unit_minutes,
    plannedMinutes: value.planned_minutes,
    status: value.status,
    startedAt: value.started_at,
    completedAt: value.completed_at,
    statusChangedAt: value.status_changed_at,
  }
}

function toReservation(value: unknown): Reservation | null {
  if (
    !isRecord(value) ||
    !isText(value.id) ||
    !isText(value.material_id) ||
    !isDecimal(value.quantity) ||
    !isDecimal(value.consumed_quantity) ||
    !(value.status === 'active' || value.status === 'released') ||
    !isInstant(value.created_at) ||
    !isNullableInstant(value.released_at)
  ) {
    return null
  }
  return {
    id: value.id,
    materialId: value.material_id,
    quantity: value.quantity,
    consumedQuantity: value.consumed_quantity,
    status: value.status,
    createdAt: value.created_at,
    releasedAt: value.released_at,
  }
}

function toPause(value: unknown): OrderPause | null {
  if (
    !isRecord(value) ||
    !isInstant(value.paused_at) ||
    typeof value.reason !== 'string' ||
    !isNullableInstant(value.resumed_at)
  ) {
    return null
  }
  return { pausedAt: value.paused_at, reason: value.reason, resumedAt: value.resumed_at }
}

/** `{ user_id, at, … }` → instante; nulo continua nulo. */
const actorInstant = (value: unknown): string | null | undefined => {
  if (value === null) return null
  return isRecord(value) && isInstant(value.at) ? value.at : undefined
}

export function toOrder(value: unknown): Order | null {
  const summary = toOrderSummary(value)
  if (!summary || !isRecord(value)) return null
  const materials = mapAll(value.materials, toMaterial)
  const operations = mapAll(value.operations, toPlannedOperation)
  const reservations = mapAll(value.reservations, toReservation)
  const pauses = mapAll(value.pauses, toPause)
  const planned = actorInstant(value.planned)
  const released = actorInstant(value.released)
  const cancelledRaw = value.cancelled
  const cancelled =
    cancelledRaw === null
      ? null
      : isRecord(cancelledRaw) &&
          isInstant(cancelledRaw.at) &&
          typeof cancelledRaw.reason === 'string'
        ? { at: cancelledRaw.at, reason: cancelledRaw.reason }
        : undefined
  if (
    !materials ||
    !operations ||
    !reservations ||
    !pauses ||
    planned === undefined ||
    released === undefined ||
    cancelled === undefined ||
    !isNullableText(value.note) ||
    !isCount(value.revision) ||
    !(value.standard_cost_id === null || isText(value.standard_cost_id)) ||
    !isNullableInstant(value.started_at) ||
    !isCount(value.good_quantity) ||
    !isCount(value.scrap_quantity) ||
    !isNullableInstant(value.completed_at) ||
    !isNullableText(value.completion_reason) ||
    !isNullableInstant(value.closed_at) ||
    !isNullableText(value.closing_note)
  ) {
    return null
  }
  return {
    ...summary,
    note: value.note,
    revision: value.revision,
    hasStandardCost: value.standard_cost_id !== null,
    materials,
    operations,
    reservations,
    plannedAt: planned,
    releasedAt: released,
    cancelled,
    startedAt: value.started_at,
    pauses,
    goodQuantity: value.good_quantity,
    scrapQuantity: value.scrap_quantity,
    completedAt: value.completed_at,
    completionReason: value.completion_reason,
    closedAt: value.closed_at,
    closingNote: value.closing_note,
  }
}

/** Operação devolvida pelas transições: só `id` e `status` interessam (a ordem é recarregada). */
export function toOperation(value: unknown): { id: string; status: OperationStatus } | null {
  if (!isRecord(value) || !isText(value.id) || !isOperationStatus(value.status)) return null
  return { id: value.id, status: value.status }
}

function toAvailabilityLine(value: unknown): AvailabilityLine | null {
  if (
    !isRecord(value) ||
    !isText(value.material_id) ||
    !isDecimal(value.required_quantity) ||
    !isDecimal(value.on_hand) ||
    !isDecimal(value.reserved_by_others) ||
    !isDecimal(value.reserved_for_order) ||
    !isDecimal(value.available_for_order) ||
    !isDecimal(value.shortage)
  ) {
    return null
  }
  return {
    materialId: value.material_id,
    requiredQuantity: value.required_quantity,
    onHand: value.on_hand,
    reservedByOthers: value.reserved_by_others,
    reservedForOrder: value.reserved_for_order,
    availableForOrder: value.available_for_order,
    shortage: value.shortage,
  }
}

export function toAvailability(value: unknown): OrderAvailability | null {
  if (!isRecord(value) || typeof value.releasable !== 'boolean') return null
  const materials = mapAll(value.materials, toAvailabilityLine)
  return materials ? { releasable: value.releasable, materials } : null
}

function toBase(value: Record<string, unknown>): {
  id: string
  recordedAt: string
  reversal: Reversal | null
} | null {
  if (
    !isText(value.id) ||
    !isInstant(value.recorded_at) ||
    typeof value.reversed !== 'boolean' ||
    !isNullableInstant(value.reversed_at) ||
    !isNullableText(value.reversal_reason)
  ) {
    return null
  }
  if (value.reversed && value.reversed_at === null) return null
  return {
    id: value.id,
    recordedAt: value.recorded_at,
    reversal: value.reversed
      ? { at: value.reversed_at as string, reason: value.reversal_reason }
      : null,
  }
}

type RecordBuilder = (
  value: Record<string, unknown>,
  base: NonNullable<ReturnType<typeof toBase>>,
) => ProductionRecord | null

const BUILDERS: Record<RecordKind, RecordBuilder> = {
  consumption: (v, base): MaterialConsumption | null =>
    isText(v.material_id) &&
    isDecimal(v.quantity) &&
    isText(v.unit_code) &&
    isDecimal(v.base_quantity) &&
    isDecimal(v.from_reservation_quantity) &&
    isDecimal(v.over_planned_quantity) &&
    isNullableText(v.reason) &&
    typeof v.is_rework === 'boolean'
      ? {
          kind: 'consumption',
          ...base,
          materialId: v.material_id,
          quantity: v.quantity,
          unitCode: v.unit_code,
          baseQuantity: v.base_quantity,
          fromReservationQuantity: v.from_reservation_quantity,
          overPlannedQuantity: v.over_planned_quantity,
          reason: v.reason,
          isRework: v.is_rework,
        }
      : null,
  loss: (v, base): MaterialLoss | null =>
    isText(v.material_id) &&
    isDecimal(v.quantity) &&
    isText(v.unit_code) &&
    isDecimal(v.base_quantity) &&
    typeof v.reason === 'string'
      ? {
          kind: 'loss',
          ...base,
          materialId: v.material_id,
          quantity: v.quantity,
          unitCode: v.unit_code,
          baseQuantity: v.base_quantity,
          reason: v.reason,
        }
      : null,
  labor: (v, base): LaborEntry | null =>
    isText(v.operation_id) &&
    isText(v.employee_id) &&
    isText(v.work_center_id) &&
    isDecimal(v.hours) &&
    isText(v.work_date) &&
    typeof v.is_rework === 'boolean' &&
    typeof v.has_rate === 'boolean'
      ? {
          kind: 'labor',
          ...base,
          operationId: v.operation_id,
          employeeId: v.employee_id,
          workCenterId: v.work_center_id,
          hours: v.hours,
          workDate: v.work_date,
          isRework: v.is_rework,
          hasRate: v.has_rate,
        }
      : null,
  machine: (v, base): MachineEntry | null =>
    isText(v.operation_id) &&
    isText(v.machine_id) &&
    isText(v.work_center_id) &&
    isDecimal(v.hours) &&
    isText(v.work_date) &&
    typeof v.is_rework === 'boolean' &&
    typeof v.has_rate === 'boolean'
      ? {
          kind: 'machine',
          ...base,
          operationId: v.operation_id,
          machineId: v.machine_id,
          workCenterId: v.work_center_id,
          hours: v.hours,
          workDate: v.work_date,
          isRework: v.is_rework,
          hasRate: v.has_rate,
        }
      : null,
  scrap: (v, base): ScrapEntry | null =>
    (v.operation_id === null || isText(v.operation_id)) &&
    isCount(v.quantity) &&
    typeof v.reason === 'string'
      ? {
          kind: 'scrap',
          ...base,
          operationId: v.operation_id,
          quantity: v.quantity,
          reason: v.reason,
        }
      : null,
}

export function toRecord(kind: RecordKind, value: unknown): ProductionRecord | null {
  if (!isRecord(value)) return null
  const base = toBase(value)
  return base ? BUILDERS[kind](value, base) : null
}

export function toRecordList(kind: RecordKind, value: unknown): ProductionRecord[] | null {
  if (!isRecord(value)) return null
  return mapAll(value.items, (item) => toRecord(kind, item))
}

export function toOutput(value: unknown): ProductionOutput | null {
  if (
    !isRecord(value) ||
    !isText(value.id) ||
    !isCount(value.quantity) ||
    !isInstant(value.recorded_at)
  ) {
    return null
  }
  let reversal: Reversal | null = null
  if (value.reversal !== null && value.reversal !== undefined) {
    const raw = value.reversal
    if (!isRecord(raw) || !isInstant(raw.reversed_at) || typeof raw.reason !== 'string') return null
    reversal = { at: raw.reversed_at, reason: raw.reason }
  }
  return { id: value.id, quantity: value.quantity, recordedAt: value.recorded_at, reversal }
}

export function toOutputPage(value: unknown): { items: ProductionOutput[]; total: number } | null {
  if (!isRecord(value) || !isCount(value.total)) return null
  const items = mapAll(value.items, toOutput)
  return items ? { items, total: value.total } : null
}

function toUsageLine(value: unknown): MaterialUsageLine | null {
  if (
    !isRecord(value) ||
    !isText(value.material_id) ||
    typeof value.in_snapshot !== 'boolean' ||
    !isText(value.base_unit_code) ||
    !isDecimal(value.required_quantity) ||
    !isDecimal(value.reserved_quantity) ||
    !isDecimal(value.consumed_from_reservation) ||
    !isDecimal(value.remaining_reserved) ||
    !isDecimal(value.over_planned_consumed) ||
    !isDecimal(value.lost_quantity)
  ) {
    return null
  }
  return {
    materialId: value.material_id,
    inSnapshot: value.in_snapshot,
    baseUnitCode: value.base_unit_code,
    requiredQuantity: value.required_quantity,
    reservedQuantity: value.reserved_quantity,
    consumedFromReservation: value.consumed_from_reservation,
    remainingReserved: value.remaining_reserved,
    overPlannedConsumed: value.over_planned_consumed,
    lostQuantity: value.lost_quantity,
  }
}

export function toMaterialUsage(value: unknown): MaterialUsageLine[] | null {
  return isRecord(value) ? mapAll(value.materials, toUsageLine) : null
}
