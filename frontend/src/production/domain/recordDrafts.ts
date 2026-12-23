// Validação e normalização dos apontamentos e das entregas (data-model.md). Quantidades e horas
// ficam em texto decimal exato (até 6 casas); peças são inteiros; opcionais vazios são omitidos.
import {
  parseMaterialQuantityInput,
  type MaterialQuantityError,
} from '../../materials/domain/materialQuantity'
import { isCivilDate, parsePieces } from './orderDraft'
import { REASON_MAX } from './reasonDraft'
import type {
  ConsumptionRequest,
  LaborRequest,
  LossRequest,
  MachineRequest,
  ScrapRequest,
} from './productionRecord'

type Draft<R, E> = { ok: true; request: R } | { ok: false; errors: E }

export type QuantityError = MaterialQuantityError
export type PiecesError = 'required' | 'invalid' | 'out_of_range'

interface UnitContext {
  /** `null`: unidades ainda não carregadas; o servidor decide. */
  allowedUnits: readonly string[] | null
}

// ---- Consumo e perda -------------------------------------------------------------------------

export interface ConsumptionDraft {
  materialId: string
  quantity: string
  unitCode: string
  reason: string
  isRework: boolean
}
export interface ConsumptionErrors {
  materialId?: 'required'
  quantity?: QuantityError
  unitCode?: 'required' | 'not_allowed'
  reason?: 'too_long'
}

function materialErrors(
  draft: { materialId: string; quantity: string; unitCode: string },
  { allowedUnits }: UnitContext,
): { errors: ConsumptionErrors; quantity: string | null } {
  const errors: ConsumptionErrors = {}
  if (draft.materialId === '') errors.materialId = 'required'
  const quantity = parseMaterialQuantityInput(draft.quantity, { sign: 'positive' })
  if (!quantity.ok) errors.quantity = quantity.error
  if (draft.unitCode === '') errors.unitCode = 'required'
  else if (allowedUnits && !allowedUnits.includes(draft.unitCode)) errors.unitCode = 'not_allowed'
  return { errors, quantity: quantity.ok ? quantity.quantity : null }
}

export function validateConsumptionDraft(
  draft: ConsumptionDraft,
  context: UnitContext,
): Draft<ConsumptionRequest, ConsumptionErrors> {
  const { errors, quantity } = materialErrors(draft, context)
  const reason = draft.reason.trim()
  if (reason.length > REASON_MAX) errors.reason = 'too_long'
  if (Object.keys(errors).length > 0 || quantity === null) return { ok: false, errors }
  return {
    ok: true,
    request: {
      materialId: draft.materialId,
      quantity,
      unitCode: draft.unitCode,
      ...(reason === '' ? {} : { reason }),
      isRework: draft.isRework,
    },
  }
}

export interface LossDraft {
  materialId: string
  quantity: string
  unitCode: string
  reason: string
}
export type LossErrors = Omit<ConsumptionErrors, 'reason'> & { reason?: 'required' | 'too_long' }

export function validateLossDraft(
  draft: LossDraft,
  context: UnitContext,
): Draft<LossRequest, LossErrors> {
  const { errors: base, quantity } = materialErrors(draft, context)
  const errors: LossErrors = { ...base }
  const reason = draft.reason.trim()
  if (reason === '') errors.reason = 'required'
  else if (reason.length > REASON_MAX) errors.reason = 'too_long'
  if (Object.keys(errors).length > 0 || quantity === null) return { ok: false, errors }
  return {
    ok: true,
    request: { materialId: draft.materialId, quantity, unitCode: draft.unitCode, reason },
  }
}

// ---- Mão de obra e máquina -------------------------------------------------------------------

interface TimeContext {
  /** Ids das operações já iniciadas (só nelas se aponta tempo). */
  startedOperationIds: readonly string[]
  /** Hoje em UTC (`AAAA-MM-DD`). */
  maxWorkDate: string
}

export type WorkDateError = 'required' | 'invalid' | 'future'

function timeErrors(
  draft: { operationId: string; hours: string; workDate: string },
  context: TimeContext,
) {
  const errors: {
    operationId?: 'required' | 'not_started'
    hours?: QuantityError
    workDate?: WorkDateError
  } = {}
  if (draft.operationId === '') errors.operationId = 'required'
  else if (!context.startedOperationIds.includes(draft.operationId)) {
    errors.operationId = 'not_started'
  }
  const hours = parseMaterialQuantityInput(draft.hours, { sign: 'positive' })
  if (!hours.ok) errors.hours = hours.error
  const date = draft.workDate.trim()
  if (date === '') errors.workDate = 'required'
  else if (!isCivilDate(date)) errors.workDate = 'invalid'
  else if (date > context.maxWorkDate) errors.workDate = 'future'
  return { errors, hours: hours.ok ? hours.quantity : null, date }
}

export interface LaborDraft {
  operationId: string
  employeeId: string
  hours: string
  workDate: string
  isRework: boolean
}
export interface LaborErrors {
  operationId?: 'required' | 'not_started'
  employeeId?: 'required'
  hours?: QuantityError
  workDate?: WorkDateError
}

export function validateLaborDraft(
  draft: LaborDraft,
  context: TimeContext,
): Draft<LaborRequest, LaborErrors> {
  const { errors: base, hours, date } = timeErrors(draft, context)
  const errors: LaborErrors = { ...base }
  if (draft.employeeId === '') errors.employeeId = 'required'
  if (Object.keys(errors).length > 0 || hours === null) return { ok: false, errors }
  return {
    ok: true,
    request: {
      operationId: draft.operationId,
      employeeId: draft.employeeId,
      hours,
      workDate: date,
      isRework: draft.isRework,
    },
  }
}

export interface MachineDraft {
  operationId: string
  machineId: string
  hours: string
  workDate: string
  isRework: boolean
}
export interface MachineErrors {
  operationId?: 'required' | 'not_started'
  machineId?: 'required' | 'not_in_work_center'
  hours?: QuantityError
  workDate?: WorkDateError
}

export function validateMachineDraft(
  draft: MachineDraft,
  context: TimeContext & { machineIdsOfOperation: (operationId: string) => readonly string[] },
): Draft<MachineRequest, MachineErrors> {
  const { errors: base, hours, date } = timeErrors(draft, context)
  const errors: MachineErrors = { ...base }
  if (draft.machineId === '') errors.machineId = 'required'
  else if (!context.machineIdsOfOperation(draft.operationId).includes(draft.machineId)) {
    errors.machineId = 'not_in_work_center'
  }
  if (Object.keys(errors).length > 0 || hours === null) return { ok: false, errors }
  return {
    ok: true,
    request: {
      operationId: draft.operationId,
      machineId: draft.machineId,
      hours,
      workDate: date,
      isRework: draft.isRework,
    },
  }
}

// ---- Refugo e entrega ------------------------------------------------------------------------

export interface ScrapDraft {
  quantity: string
  reason: string
  operationId: string
}
export interface ScrapErrors {
  quantity?: PiecesError
  reason?: 'required' | 'too_long'
}

export function validateScrapDraft(draft: ScrapDraft): Draft<ScrapRequest, ScrapErrors> {
  const errors: ScrapErrors = {}
  const pieces = parsePieces(draft.quantity)
  if (!pieces.ok) errors.quantity = pieces.error
  const reason = draft.reason.trim()
  if (reason === '') errors.reason = 'required'
  else if (reason.length > REASON_MAX) errors.reason = 'too_long'
  if (Object.keys(errors).length > 0 || !pieces.ok) return { ok: false, errors }
  return {
    ok: true,
    request: {
      quantity: pieces.value,
      reason,
      ...(draft.operationId === '' ? {} : { operationId: draft.operationId }),
    },
  }
}

/** Quantidade de uma entrega: inteiro de 1 a 1.000.000. */
export const validateOutputQuantity = parsePieces
