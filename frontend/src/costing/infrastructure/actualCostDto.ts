// Validação e tradução das respostas de custo real e relatórios (contracts/report-gateways.md).
// Qualquer violação devolve `null` (resposta inteira `unexpected`); `movement_id`, `rate_id` e
// campos extras são descartados.
import { isDecimalText } from '../../materialStock/domain/decimalText'
import { parseReportDate } from '../../shared/domain/reportPeriod'
import type { ReportPage } from '../../shared/domain/reportPagination'
import {
  COST_COMPONENTS,
  ISSUE_CODES,
  SOURCE_KINDS,
  type ActualCost,
  type ActualCostIssue,
  type ActualCostLine,
  type CostComponents,
  type Variance,
} from '../domain/actualCost'
import type { OrderCostReportRow, VariantCostReportRow } from '../domain/costReports'
import { isRecord } from './costingHttp'

type Raw = Record<string, unknown>

const INVALID = Symbol('invalid')

function fail(): never {
  throw INVALID
}

const text = (value: unknown): string =>
  typeof value === 'string' && value !== '' ? value : fail()
const flag = (value: unknown): boolean => (typeof value === 'boolean' ? value : fail())
const count = (value: unknown): number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : fail()
const decimal = (value: unknown): string => (isDecimalText(value, 'free') ? value : fail())
const instant = (value: unknown): string =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : fail()
const civilDate = (value: unknown): string =>
  typeof value === 'string' && parseReportDate(value) ? value : fail()
/** Campo opcional ou anulável do contrato: ausente e `null` viram `null`. */
const optional = <T>(value: unknown, convert: (item: unknown) => T): T | null =>
  value === null || value === undefined ? null : convert(value)
/** Campo obrigatório que aceita `null`. */
const nullable = <T>(value: unknown, convert: (item: unknown) => T): T | null =>
  value === null ? null : convert(value)
const oneOf = <T extends string>(value: unknown, options: readonly T[]): T =>
  options.find((item) => item === value) ?? fail()
const record = (value: unknown): Raw => (isRecord(value) ? value : fail())
const list = <T>(value: unknown, convert: (item: unknown) => T): T[] =>
  Array.isArray(value) ? value.map(convert) : fail()

function guarded<T>(convert: () => T): T | null {
  try {
    return convert()
  } catch (error) {
    if (error === INVALID) return null
    throw error
  }
}

function components(value: unknown): CostComponents {
  const raw = record(value)
  const read = (key: string) => nullable(raw[key], decimal)
  return Object.fromEntries(
    [...COST_COMPONENTS, 'total' as const].map((key) => [key, read(key)]),
  ) as CostComponents
}

function line(value: unknown): ActualCostLine {
  const raw = record(value)
  return {
    component: oneOf(raw.component, COST_COMPONENTS),
    sourceKind: oneOf(raw.source_kind, SOURCE_KINDS),
    sourceId: text(raw.source_id),
    isRework: flag(raw.is_rework),
    value: nullable(raw.value, decimal),
    materialId: optional(raw.material_id, text),
    baseQuantity: optional(raw.base_quantity, decimal),
    overPlannedQuantity: optional(raw.over_planned_quantity, decimal),
    employeeId: optional(raw.employee_id, text),
    machineId: optional(raw.machine_id, text),
    hours: optional(raw.hours, decimal),
    workDate: optional(raw.work_date, civilDate),
    rate: optional(raw.rate, decimal),
  }
}

function issue(value: unknown): ActualCostIssue {
  const raw = record(value)
  return {
    code: oneOf(raw.code, ISSUE_CODES),
    sourceId: text(raw.source_id),
    referenceId: optional(raw.reference_id, text),
    workDate: optional(raw.work_date, civilDate),
  }
}

export function toActualCost(value: unknown): ActualCost | null {
  return guarded(() => {
    const raw = record(value)
    return {
      orderId: text(raw.order_id),
      orderNumber: count(raw.order_number),
      variantId: text(raw.variant_id),
      status: text(raw.status),
      isProvisional: flag(raw.is_provisional),
      isComplete: flag(raw.is_complete),
      goodQuantity: count(raw.good_quantity),
      scrapQuantity: count(raw.scrap_quantity),
      components: components(raw.components),
      unitCost: nullable(raw.unit_cost, decimal),
      reworkCost: nullable(raw.rework_cost, decimal),
      frozenAt: optional(raw.frozen_at, instant),
      lines: list(raw.lines, line),
      issues: list(raw.issues, issue),
    }
  })
}

export function toVariance(value: unknown): Variance | null {
  return guarded(() => {
    const raw = record(value)
    return {
      orderId: text(raw.order_id),
      standardCostId: text(raw.standard_cost_id),
      isProvisional: flag(raw.is_provisional),
      goodQuantity: count(raw.good_quantity),
      standardUnit: components(raw.standard_unit),
      standard: components(raw.standard),
      actual: components(raw.actual),
      variance: components(raw.variance),
      variancePercent: components(raw.variance_percent),
      plannedSetupMinutes: decimal(raw.planned_setup_minutes),
      reworkCost: nullable(raw.rework_cost, decimal),
    }
  })
}

function page<T>(value: unknown, convert: (item: unknown) => T): ReportPage<T> | null {
  return guarded(() => {
    const raw = record(value)
    return {
      items: list(raw.items, convert),
      limit: count(raw.limit),
      offset: count(raw.offset),
      total: count(raw.total),
    }
  })
}

/** Identificação da variante na linha (ADR-025): obrigatória e não nula. */
const variantLabel = (raw: Raw) => ({
  sku: text(raw.sku),
  productId: text(raw.product_id),
  productName: text(raw.product_name),
})

function orderRow(value: unknown): OrderCostReportRow {
  const raw = record(value)
  return {
    orderId: text(raw.order_id),
    orderNumber: count(raw.order_number),
    variantId: text(raw.variant_id),
    ...variantLabel(raw),
    closedAt: instant(raw.closed_at),
    goodQuantity: count(raw.good_quantity),
    scrapQuantity: count(raw.scrap_quantity),
    isComplete: flag(raw.is_complete),
    actualTotal: nullable(raw.actual_total, decimal),
    unitCost: nullable(raw.unit_cost, decimal),
    standardTotal: decimal(raw.standard_total),
    varianceTotal: nullable(raw.variance_total, decimal),
  }
}

function variantRow(value: unknown): VariantCostReportRow {
  const raw = record(value)
  return {
    variantId: text(raw.variant_id),
    ...variantLabel(raw),
    orders: count(raw.orders),
    incompleteOrders: count(raw.incomplete_orders),
    goodQuantity: count(raw.good_quantity),
    actualTotal: nullable(raw.actual_total, decimal),
    averageUnitCost: nullable(raw.average_unit_cost, decimal),
    currentStandardUnitCost: nullable(raw.current_standard_unit_cost, decimal),
    varianceTotal: nullable(raw.variance_total, decimal),
  }
}

export const toOrderCostReportPage = (value: unknown) => page(value, orderRow)
export const toVariantCostReportPage = (value: unknown) => page(value, variantRow)
