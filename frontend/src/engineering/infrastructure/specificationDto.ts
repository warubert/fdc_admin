// Validação e tradução das respostas de engenharia (research R12). Qualquer violação do contrato
// devolve `null`: a resposta inteira vira `unexpected`, nunca uma exibição parcial. Os autores
// (`created_by` etc.) são validados e descartados.
import { isRecord } from '../../catalog/infrastructure/catalogHttp'
import { isUnitCode } from '../../materials/domain/unit'
import { isDecimalText } from '../../materialStock/domain/decimalText'
import {
  ITEM_KINDS,
  VERSION_ORIGINS,
  VERSION_STATUSES,
  type ItemKind,
  type SpecificationItem,
  type SpecificationOperation,
  type SpecificationVersion,
  type SpecificationVersionSummary,
  type VersionOrigin,
  type VersionStatus,
} from '../domain/specification'

const isText = (value: unknown): value is string => typeof value === 'string'
const isNullableText = (value: unknown): value is string | null =>
  value === null || typeof value === 'string'
const isPositiveInt = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1
const isInstant = (value: unknown): value is string =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value))
const isNullableInstant = (value: unknown): value is string | null =>
  value === null || isInstant(value)
/** Decimal sem sinal. */
const isAmount = (value: unknown): value is string =>
  isDecimalText(value, 'free') && !value.startsWith('-')

const isStatus = (value: unknown): value is VersionStatus =>
  (VERSION_STATUSES as readonly unknown[]).includes(value)
const isOrigin = (value: unknown): value is VersionOrigin =>
  (VERSION_ORIGINS as readonly unknown[]).includes(value)
const isKind = (value: unknown): value is ItemKind =>
  (ITEM_KINDS as readonly unknown[]).includes(value)

export function toVersionSummary(
  value: unknown,
  expectedVariantId?: string,
): SpecificationVersionSummary | null {
  if (
    !isRecord(value) ||
    !isText(value.id) ||
    !isText(value.variant_id) ||
    (expectedVariantId !== undefined && value.variant_id !== expectedVariantId) ||
    !isPositiveInt(value.version_number) ||
    !isStatus(value.status) ||
    !isPositiveInt(value.revision) ||
    !isOrigin(value.origin) ||
    !isNullableText(value.source_version_id) ||
    !isNullableText(value.notes) ||
    !isText(value.created_by) ||
    !isInstant(value.created_at) ||
    !isNullableText(value.approved_by) ||
    !isNullableInstant(value.approved_at) ||
    !isNullableText(value.obsoleted_by) ||
    !isNullableInstant(value.obsoleted_at)
  ) {
    return null
  }
  return {
    id: value.id,
    variantId: value.variant_id,
    versionNumber: value.version_number,
    status: value.status,
    revision: value.revision,
    origin: value.origin,
    sourceVersionId: value.source_version_id,
    notes: value.notes,
    createdAt: value.created_at,
    approvedAt: value.approved_at,
    obsoletedAt: value.obsoleted_at,
  }
}

function toItem(value: unknown): SpecificationItem | null {
  if (
    !isRecord(value) ||
    !isPositiveInt(value.position) ||
    !isText(value.material_id) ||
    !isKind(value.kind) ||
    !isAmount(value.quantity) ||
    !isUnitCode(value.unit) ||
    !isUnitCode(value.base_unit) ||
    !isAmount(value.base_quantity) ||
    !isAmount(value.planned_loss_percent) ||
    !isAmount(value.gross_base_quantity)
  ) {
    return null
  }
  return {
    position: value.position,
    materialId: value.material_id,
    kind: value.kind,
    quantity: value.quantity,
    unit: value.unit,
    baseUnit: value.base_unit,
    baseQuantity: value.base_quantity,
    plannedLossPercent: value.planned_loss_percent,
    grossBaseQuantity: value.gross_base_quantity,
  }
}

function toOperation(value: unknown): SpecificationOperation | null {
  if (
    !isRecord(value) ||
    !isPositiveInt(value.sequence) ||
    value.sequence > 9999 ||
    !isText(value.name) ||
    !isText(value.work_center_id) ||
    !isNullableText(value.machine_id) ||
    !isAmount(value.setup_minutes) ||
    !isAmount(value.run_minutes_per_unit)
  ) {
    return null
  }
  return {
    sequence: value.sequence,
    name: value.name,
    workCenterId: value.work_center_id,
    machineId: value.machine_id,
    setupMinutes: value.setup_minutes,
    runMinutesPerUnit: value.run_minutes_per_unit,
  }
}

function toArray<T>(value: unknown, convert: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(value)) return null
  const items = value.map(convert)
  return items.some((item) => item === null) ? null : (items as T[])
}

export function toVersion(value: unknown, expectedVariantId?: string): SpecificationVersion | null {
  const summary = toVersionSummary(value, expectedVariantId)
  if (!summary || !isRecord(value)) return null
  const items = toArray(value.items, toItem)
  const operations = toArray(value.operations, toOperation)
  return items && operations ? { ...summary, items, operations } : null
}

export function toVersionList(
  value: unknown,
  expectedVariantId: string,
): SpecificationVersionSummary[] | null {
  return toArray(value, (item) => toVersionSummary(item, expectedVariantId))
}

/** `{ version: null }` = variante sem versão vigente (e continua vendável). */
export function toCurrent(
  value: unknown,
  expectedVariantId: string,
): { version: SpecificationVersion | null } | null {
  if (!isRecord(value) || !('version' in value)) return null
  if (value.version === null) return { version: null }
  const version = toVersion(value.version, expectedVariantId)
  return version ? { version } : null
}
