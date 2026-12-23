// Validação e tradução das respostas de custeio. Qualquer violação do contrato devolve `null`:
// a resposta inteira vira `unexpected`, nunca uma exibição parcial. Decimais seguem o padrão
// `free` (aceita sinal, para margens) e ficam como texto; nulos são preservados; os autores
// (`created_by_user_id`, `cancelled_by_user_id`) são validados e descartados.
import { isRecord } from '../../catalog/infrastructure/catalogHttp'
import { isUnitCode } from '../../materials/domain/unit'
import { isDecimalText } from '../../materialStock/domain/decimalText'
import type {
  EffectiveOverheadRate,
  OverheadRate,
  OverheadRateStatus,
} from '../domain/overheadRate'
import type {
  AppliedMachineRate,
  AppliedRate,
  ComponentTotals,
  CostEstimate,
  CostItemKind,
  EstimateStatus,
  ItemCostLine,
  Margin,
  OperationCostLine,
  OverheadLine,
  Pendency,
  PendencyKind,
  Price,
  ProductCostSummary,
  StandardCost,
  StandardCostSummary,
  VariantCost,
  VariantCostRow,
  VariantLifecycleStatus,
} from '../domain/variantCost'

const isText = (value: unknown): value is string => typeof value === 'string'
const isNullableText = (value: unknown): value is string | null | undefined =>
  value === null || value === undefined || typeof value === 'string'
const isInt = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value)
const isPositiveInt = (value: unknown): value is number => isInt(value) && value >= 1
const isCount = (value: unknown): value is number => isInt(value) && value >= 0
const isInstant = (value: unknown): value is string =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value))
const DATE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/
const isDate = (value: unknown): value is string => typeof value === 'string' && DATE.test(value)
const isDecimal = (value: unknown): value is string => isDecimalText(value, 'free')
const isNullableDecimal = (value: unknown): value is string | null =>
  value === null || isDecimal(value)

const ESTIMATE_STATUSES: readonly EstimateStatus[] = [
  'complete',
  'incomplete',
  'no_current_specification',
]
const ITEM_KINDS: readonly CostItemKind[] = ['direct_material', 'packaging']
const PENDENCY_KINDS: readonly PendencyKind[] = [
  'material_without_cost',
  'labor_rate_missing',
  'machine_rate_missing',
  'overhead_rate_missing',
]
const LIFECYCLES: readonly VariantLifecycleStatus[] = ['active', 'archived']
const RATE_STATUSES: readonly OverheadRateStatus[] = ['active', 'cancelled']

const oneOf = <T extends string>(list: readonly T[], value: unknown): value is T =>
  (list as readonly unknown[]).includes(value)

/** Vazio (`null`) = "valor inválido"; só `undefined`-seguro porque cada campo é conferido. */
function toAppliedRate(value: unknown): AppliedRate | null {
  if (
    !isRecord(value) ||
    !isText(value.rate_id) ||
    !isDecimal(value.hourly_rate) ||
    !isDate(value.effective_from)
  ) {
    return null
  }
  return {
    rateId: value.rate_id,
    hourlyRate: value.hourly_rate,
    effectiveFrom: value.effective_from,
  }
}

function toMachineRate(value: unknown): AppliedMachineRate | null {
  const base = toAppliedRate(value)
  if (
    !base ||
    !isRecord(value) ||
    !isDecimal(value.depreciation_per_hour) ||
    !isDecimal(value.energy_per_hour) ||
    !isDecimal(value.maintenance_per_hour)
  ) {
    return null
  }
  return {
    ...base,
    depreciationPerHour: value.depreciation_per_hour,
    energyPerHour: value.energy_per_hour,
    maintenancePerHour: value.maintenance_per_hour,
  }
}

function toItemLine(value: unknown): ItemCostLine | null {
  if (
    !isRecord(value) ||
    !isPositiveInt(value.position) ||
    !isText(value.material_id) ||
    !oneOf(ITEM_KINDS, value.kind) ||
    !isDecimal(value.base_quantity) ||
    !isUnitCode(value.base_unit) ||
    !isDecimal(value.planned_loss_percent) ||
    !isDecimal(value.gross_quantity) ||
    !isNullableDecimal(value.average_unit_cost) ||
    !isNullableDecimal(value.cost)
  ) {
    return null
  }
  return {
    position: value.position,
    materialId: value.material_id,
    kind: value.kind,
    baseQuantity: value.base_quantity,
    baseUnit: value.base_unit,
    plannedLossPercent: value.planned_loss_percent,
    grossQuantity: value.gross_quantity,
    averageUnitCost: value.average_unit_cost,
    cost: value.cost,
  }
}

function toOperationLine(value: unknown): OperationCostLine | null {
  if (
    !isRecord(value) ||
    !isPositiveInt(value.sequence) ||
    !isText(value.name) ||
    !isText(value.work_center_id) ||
    !(value.machine_id === null || isText(value.machine_id)) ||
    !isDecimal(value.setup_minutes) ||
    !isDecimal(value.per_unit_minutes) ||
    !isNullableDecimal(value.labor_cost) ||
    !isNullableDecimal(value.machine_cost)
  ) {
    return null
  }
  const laborRate = value.labor_rate === null ? null : toAppliedRate(value.labor_rate)
  const machineRate = value.machine_rate === null ? null : toMachineRate(value.machine_rate)
  if ((value.labor_rate !== null && !laborRate) || (value.machine_rate !== null && !machineRate)) {
    return null
  }
  return {
    sequence: value.sequence,
    name: value.name,
    workCenterId: value.work_center_id,
    machineId: value.machine_id,
    setupMinutes: value.setup_minutes,
    perUnitMinutes: value.per_unit_minutes,
    laborRate,
    laborCost: value.labor_cost,
    machineRate,
    machineCost: value.machine_cost,
  }
}

function toOverheadLine(value: unknown): OverheadLine | null {
  if (
    !isRecord(value) ||
    !isDecimal(value.direct_labor_minutes) ||
    !isDecimal(value.direct_labor_hours) ||
    !isNullableDecimal(value.cost)
  ) {
    return null
  }
  const rate = value.rate === null ? null : toAppliedRate(value.rate)
  if (value.rate !== null && !rate) return null
  return {
    directLaborMinutes: value.direct_labor_minutes,
    directLaborHours: value.direct_labor_hours,
    rate,
    cost: value.cost,
  }
}

function toTotals(value: unknown): ComponentTotals | null {
  if (
    !isRecord(value) ||
    !isNullableDecimal(value.direct_material) ||
    !isNullableDecimal(value.packaging) ||
    !isNullableDecimal(value.labor) ||
    !isNullableDecimal(value.machine) ||
    !isNullableDecimal(value.overhead) ||
    !isNullableDecimal(value.total)
  ) {
    return null
  }
  return {
    directMaterial: value.direct_material,
    packaging: value.packaging,
    labor: value.labor,
    machine: value.machine,
    overhead: value.overhead,
    total: value.total,
  }
}

function toPendency(value: unknown): Pendency | null {
  if (
    !isRecord(value) ||
    !oneOf(PENDENCY_KINDS, value.kind) ||
    !isNullableText(value.material_id) ||
    !isNullableText(value.work_center_id) ||
    !isNullableText(value.machine_id)
  ) {
    return null
  }
  return {
    kind: value.kind,
    materialId: value.material_id ?? null,
    workCenterId: value.work_center_id ?? null,
    machineId: value.machine_id ?? null,
  }
}

/** `null` = lista inválida; um item inválido anula tudo. */
function mapAll<T>(value: unknown, convert: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(value)) return null
  const result: T[] = []
  for (const item of value) {
    const converted = convert(item)
    if (converted === null) return null
    result.push(converted)
  }
  return result
}

function toEstimate(value: unknown): CostEstimate | null {
  if (
    !isRecord(value) ||
    !oneOf(ESTIMATE_STATUSES, value.status) ||
    !isDate(value.reference_date) ||
    !(value.specification_version_id === null || isText(value.specification_version_id)) ||
    !(
      value.specification_version_number === null ||
      isPositiveInt(value.specification_version_number)
    )
  ) {
    return null
  }
  const items = value.items === null ? null : mapAll(value.items, toItemLine)
  const operations = value.operations === null ? null : mapAll(value.operations, toOperationLine)
  const overhead = value.overhead === null ? null : toOverheadLine(value.overhead)
  const totals = value.totals === null ? null : toTotals(value.totals)
  const pendencies = mapAll(value.pendencies, toPendency)
  if (
    (value.items !== null && !items) ||
    (value.operations !== null && !operations) ||
    (value.overhead !== null && !overhead) ||
    (value.totals !== null && !totals) ||
    !pendencies
  ) {
    return null
  }
  return {
    status: value.status,
    referenceDate: value.reference_date,
    specificationVersionId: value.specification_version_id,
    specificationVersionNumber: value.specification_version_number,
    items,
    operations,
    overhead,
    totals,
    pendencies,
  }
}

function toMargin(value: unknown): Margin | null {
  if (!isRecord(value) || !isNullableDecimal(value.amount) || !isNullableDecimal(value.percent)) {
    return null
  }
  return { amount: value.amount, percent: value.percent }
}

function toPrice(value: unknown): Price | null {
  if (!isRecord(value) || !isDecimal(value.amount) || value.currency !== 'BRL') return null
  return { amount: value.amount, currency: 'BRL' }
}

export function toStandardCostSummary(
  value: unknown,
  expectedVariantId?: string,
): StandardCostSummary | null {
  if (
    !isRecord(value) ||
    !isText(value.id) ||
    !isText(value.variant_id) ||
    (expectedVariantId !== undefined && value.variant_id !== expectedVariantId) ||
    !isText(value.specification_version_id) ||
    !isPositiveInt(value.specification_version_number) ||
    typeof value.specification_version_is_current !== 'boolean' ||
    typeof value.is_current !== 'boolean' ||
    !isDate(value.reference_date) ||
    !isDecimal(value.total_cost) ||
    !isText(value.created_by_user_id) ||
    !isInstant(value.created_at)
  ) {
    return null
  }
  return {
    id: value.id,
    variantId: value.variant_id,
    specificationVersionId: value.specification_version_id,
    specificationVersionNumber: value.specification_version_number,
    specificationVersionIsCurrent: value.specification_version_is_current,
    isCurrent: value.is_current,
    referenceDate: value.reference_date,
    totalCost: value.total_cost,
    createdAt: value.created_at,
  }
}

export function toStandardCostList(
  value: unknown,
  expectedVariantId: string,
): StandardCostSummary[] | null {
  return mapAll(value, (item) => toStandardCostSummary(item, expectedVariantId))
}

export function toStandardCost(value: unknown): StandardCost | null {
  const summary = toStandardCostSummary(value)
  if (!summary || !isRecord(value)) return null
  const items = mapAll(value.items, toItemLine)
  const operations = mapAll(value.operations, toOperationLine)
  const overhead = toOverheadLine(value.overhead)
  const totals = toTotals(value.totals)
  if (!items || !operations || !overhead || !totals) return null
  return { ...summary, items, operations, overhead, totals }
}

export function toVariantCost(value: unknown, expectedVariantId?: string): VariantCost | null {
  if (
    !isRecord(value) ||
    !isText(value.variant_id) ||
    (expectedVariantId !== undefined && value.variant_id !== expectedVariantId) ||
    !isText(value.product_id) ||
    !oneOf(LIFECYCLES, value.variant_status)
  ) {
    return null
  }
  const estimate = toEstimate(value.estimate)
  const standard =
    value.current_standard_cost === null ? null : toStandardCostSummary(value.current_standard_cost)
  const price = value.price === null ? null : toPrice(value.price)
  const estimatedMargin = toMargin(value.estimated_margin)
  const standardMargin = toMargin(value.standard_margin)
  if (
    !estimate ||
    (value.current_standard_cost !== null && !standard) ||
    (value.price !== null && !price) ||
    !estimatedMargin ||
    !standardMargin
  ) {
    return null
  }
  return {
    variantId: value.variant_id,
    productId: value.product_id,
    variantStatus: value.variant_status,
    estimate,
    currentStandardCost: standard,
    price,
    estimatedMargin,
    standardMargin,
  }
}

function toRow(value: unknown): VariantCostRow | null {
  if (
    !isRecord(value) ||
    !isText(value.variant_id) ||
    !isText(value.sku) ||
    !oneOf(LIFECYCLES, value.variant_status) ||
    !oneOf(ESTIMATE_STATUSES, value.estimate_status) ||
    !isNullableDecimal(value.estimated_cost) ||
    !isNullableDecimal(value.standard_cost)
  ) {
    return null
  }
  const price = value.price === null ? null : toPrice(value.price)
  const estimatedMargin = toMargin(value.estimated_margin)
  const standardMargin = toMargin(value.standard_margin)
  if ((value.price !== null && !price) || !estimatedMargin || !standardMargin) return null
  return {
    variantId: value.variant_id,
    sku: value.sku,
    variantStatus: value.variant_status,
    estimateStatus: value.estimate_status,
    estimatedCost: value.estimated_cost,
    standardCost: value.standard_cost,
    price,
    estimatedMargin,
    standardMargin,
  }
}

export function toProductCostSummary(
  value: unknown,
  expectedProductId: string,
): ProductCostSummary | null {
  if (
    !isRecord(value) ||
    value.product_id !== expectedProductId ||
    !isDate(value.reference_date) ||
    !isNullableDecimal(value.min_estimated_cost) ||
    !isNullableDecimal(value.max_estimated_cost) ||
    !isNullableDecimal(value.min_standard_cost) ||
    !isNullableDecimal(value.max_standard_cost) ||
    !isCount(value.incomplete_count) ||
    !isCount(value.without_specification_count) ||
    !isCount(value.without_standard_count) ||
    typeof value.truncated !== 'boolean'
  ) {
    return null
  }
  const variants = mapAll(value.variants, toRow)
  if (!variants) return null
  return {
    productId: value.product_id,
    referenceDate: value.reference_date,
    variants,
    minEstimatedCost: value.min_estimated_cost,
    maxEstimatedCost: value.max_estimated_cost,
    minStandardCost: value.min_standard_cost,
    maxStandardCost: value.max_standard_cost,
    incompleteCount: value.incomplete_count,
    withoutSpecificationCount: value.without_specification_count,
    withoutStandardCount: value.without_standard_count,
    truncated: value.truncated,
  }
}

export function toOverheadRate(value: unknown): OverheadRate | null {
  if (
    !isRecord(value) ||
    !isText(value.id) ||
    !isDecimal(value.hourly_rate) ||
    !isDate(value.effective_from) ||
    !oneOf(RATE_STATUSES, value.status) ||
    !isText(value.created_by_user_id) ||
    !isInstant(value.created_at) ||
    !(value.cancelled_by_user_id === null || isText(value.cancelled_by_user_id)) ||
    !(value.cancelled_at === null || isInstant(value.cancelled_at))
  ) {
    return null
  }
  return {
    id: value.id,
    hourlyRate: value.hourly_rate,
    effectiveFrom: value.effective_from,
    status: value.status,
    createdAt: value.created_at,
    cancelledAt: value.cancelled_at,
  }
}

export const toOverheadRateList = (value: unknown): OverheadRate[] | null =>
  mapAll(value, toOverheadRate)

export function toEffectiveOverheadRate(value: unknown): EffectiveOverheadRate | null {
  if (!isRecord(value) || !isDate(value.date) || value.rate === undefined) return null
  const rate = value.rate === null ? null : toOverheadRate(value.rate)
  if (value.rate !== null && !rate) return null
  return { date: value.date, rate }
}
