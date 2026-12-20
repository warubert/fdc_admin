// Validação e tradução das respostas de recursos. Qualquer violação do contrato devolve `null`
// (a resposta vira `unexpected`; FR-027). Dados de colaborador nunca são registrados.
import { isRecord } from '../../catalog/infrastructure/catalogHttp'
import { isCivilDate } from '../domain/civilDate'
import type {
  CivilDate,
  EffectiveRate,
  LaborRate,
  MachineRate,
  Rate,
  RateStatus,
} from '../domain/rate'
import type { Employee, JobFunction, Machine, ResourceStatus, WorkCenter } from '../domain/resource'

const isText = (value: unknown): value is string => typeof value === 'string'
const isNullableText = (value: unknown): value is string | null =>
  value === null || typeof value === 'string'
export const isResourceStatus = (value: unknown): value is ResourceStatus =>
  value === 'active' || value === 'inactive'

export function toWorkCenter(value: unknown): WorkCenter | null {
  if (
    !isRecord(value) ||
    !isText(value.id) ||
    !isText(value.name) ||
    !isText(value.code) ||
    !isNullableText(value.description) ||
    !isResourceStatus(value.status)
  ) {
    return null
  }
  return {
    id: value.id,
    name: value.name,
    code: value.code,
    description: value.description,
    status: value.status,
  }
}

export function toMachine(value: unknown): Machine | null {
  if (
    !isRecord(value) ||
    !isText(value.id) ||
    !isText(value.name) ||
    !isText(value.code) ||
    !isText(value.work_center_id) ||
    !isText(value.work_center_code) ||
    !isResourceStatus(value.status)
  ) {
    return null
  }
  return {
    id: value.id,
    name: value.name,
    code: value.code,
    workCenterId: value.work_center_id,
    workCenterCode: value.work_center_code,
    status: value.status,
  }
}

export function toJobFunction(value: unknown): JobFunction | null {
  if (
    !isRecord(value) ||
    !isText(value.id) ||
    !isText(value.name) ||
    !isResourceStatus(value.status)
  ) {
    return null
  }
  return { id: value.id, name: value.name, status: value.status }
}

export function toEmployee(value: unknown): Employee | null {
  if (
    !isRecord(value) ||
    !isText(value.id) ||
    !isText(value.name) ||
    !isText(value.job_function_id) ||
    !isText(value.job_function_name) ||
    !isNullableText(value.registration_code) ||
    !isResourceStatus(value.status)
  ) {
    return null
  }
  return {
    id: value.id,
    name: value.name,
    jobFunctionId: value.job_function_id,
    jobFunctionName: value.job_function_name,
    registrationCode: value.registration_code,
    status: value.status,
  }
}

/** Lista cujos itens passam todos pela tradução; um item inválido invalida a lista. */
export function toList<T>(value: unknown, convert: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(value)) return null
  const items = value.map(convert)
  return items.some((item) => item === null) ? null : (items as T[])
}

const RATE_VALUE = /^[0-9]{1,9}(\.[0-9]{1,6})?$/
export const isRateValueText = (value: unknown): value is string =>
  typeof value === 'string' && RATE_VALUE.test(value)
const isRateStatus = (value: unknown): value is RateStatus =>
  value === 'active' || value === 'cancelled'

/** Campos comuns a taxas de centro e de máquina; `null` se algo fugir do contrato. */
export function toRateCommon(value: Record<string, unknown>): {
  id: string
  effectiveFrom: CivilDate
  status: RateStatus
  createdAt: string
  cancelledAt: string | null
} | null {
  if (
    !isText(value.id) ||
    value.currency !== 'BRL' ||
    value.time_unit !== 'hour' ||
    !isText(value.effective_from) ||
    !isCivilDate(value.effective_from) ||
    !isRateStatus(value.status) ||
    !isText(value.created_at) ||
    !isNullableText(value.cancelled_at)
  ) {
    return null
  }
  return {
    id: value.id,
    effectiveFrom: value.effective_from,
    status: value.status,
    createdAt: value.created_at,
    cancelledAt: value.cancelled_at,
  }
}

export function toLaborRate(value: unknown): LaborRate | null {
  if (!isRecord(value) || !isText(value.work_center_id) || !isRateValueText(value.hourly_rate)) {
    return null
  }
  const common = toRateCommon(value)
  if (!common) return null
  return {
    ownerKind: 'work_center',
    workCenterId: value.work_center_id,
    hourlyRate: value.hourly_rate,
    ...common,
  }
}

export function toMachineRate(value: unknown): MachineRate | null {
  if (
    !isRecord(value) ||
    !isText(value.machine_id) ||
    !isRateValueText(value.depreciation_per_hour) ||
    !isRateValueText(value.energy_per_hour) ||
    !isRateValueText(value.maintenance_per_hour) ||
    !isRateValueText(value.hourly_rate)
  ) {
    return null
  }
  const common = toRateCommon(value)
  if (!common) return null
  return {
    ownerKind: 'machine',
    machineId: value.machine_id,
    depreciationPerHour: value.depreciation_per_hour,
    energyPerHour: value.energy_per_hour,
    maintenancePerHour: value.maintenance_per_hour,
    hourlyRate: value.hourly_rate,
    ...common,
  }
}

/** `{ date, rate }` com a data igual à pedida; `rate: null` = "Sem taxa vigente". */
export function toEffectiveRate<R extends Rate>(
  value: unknown,
  expectedDate: CivilDate,
  convert: (item: unknown) => R | null,
): EffectiveRate | null {
  if (!isRecord(value) || value.date !== expectedDate) return null
  if (value.rate === null) return { date: expectedDate, rate: null }
  const rate = convert(value.rate)
  return rate ? { date: expectedDate, rate } : null
}
