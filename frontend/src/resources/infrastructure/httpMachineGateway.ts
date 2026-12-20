import { createAuthorizedClient } from '../../api/client'
import type { paths as ResourcesPaths } from '../../api/generated/resources'
import type { CredentialStore } from '../../identity/application/ports'
import type { MachineGateway } from '../application/ports'
import type { MachineRate } from '../domain/rate'
import type { Machine } from '../domain/resource'
import type { ResourceConflictReason } from '../domain/resourceError'
import { toEffectiveRate, toList, toMachine, toMachineRate } from './resourceDto'
import {
  ADD_RATE_CONFLICTS,
  attempt,
  CANCEL_RATE_CONFLICTS,
  OPERATION_ERRORS,
  resourceErrorFrom,
  singleResult,
  unexpected,
  type ResourceResult,
} from './resourcesHttp'

export interface HttpMachineGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

const COLLECTION = '/api/v1/admin/resources/machines'
const ITEM = '/api/v1/admin/resources/machines/{machine_id}'
const STATUS = '/api/v1/admin/resources/machines/{machine_id}/status'
const RATES = '/api/v1/admin/resources/machines/{machine_id}/rates'
const EFFECTIVE = '/api/v1/admin/resources/machines/{machine_id}/rates/effective'
const CANCEL = '/api/v1/admin/resources/machines/{machine_id}/rates/{rate_id}/cancel'

const REFERENCE_CONFLICTS: readonly ResourceConflictReason[] = [
  'duplicate_code',
  'inactive_reference',
]

function rate(
  result: { data?: unknown; error?: unknown; response: Response },
  expected: number,
  map: Parameters<typeof singleResult>[2],
  conflicts: readonly ResourceConflictReason[],
  machineId: string,
  rateId?: string,
): ResourceResult<MachineRate> {
  const outcome = singleResult(result, expected, map, toMachineRate, conflicts, rateId)
  return outcome.ok && outcome.value.machineId !== machineId ? unexpected() : outcome
}

/**
 * Gateway de máquinas e de taxas de máquina sobre o cliente tipado autenticado. Só as consultas
 * são repetidas após renovar a sessão; as escritas nunca são repetidas. A taxa nunca envia o
 * total (`hourly_rate`). Nada é registrado em log.
 */
export function createHttpMachineGateway(options: HttpMachineGatewayOptions): MachineGateway {
  const client = createAuthorizedClient<ResourcesPaths>(options)
  const body = (input: { name: string; code: string; workCenterId: string }) => ({
    name: input.name,
    code: input.code,
    work_center_id: input.workCenterId,
  })

  return {
    list: ({ limit, offset, status, workCenterId }, signal) =>
      attempt(async (): Promise<ResourceResult<Machine[]>> => {
        const { data, error, response } = await client.GET(COLLECTION, {
          params: {
            query: {
              limit,
              offset,
              ...(status ? { status } : {}),
              ...(workCenterId ? { work_center_id: workCenterId } : {}),
            },
          },
          signal,
        })
        if (response.status !== 200) {
          return resourceErrorFrom(response, error, OPERATION_ERRORS.list)
        }
        const items = toList(data as unknown, toMachine)
        return items ? { ok: true, value: items } : unexpected()
      }),

    get: (id, signal) =>
      attempt(async () => {
        const result = await client.GET(ITEM, { params: { path: { machine_id: id } }, signal })
        return singleResult(result, 200, OPERATION_ERRORS.get, toMachine, [], id)
      }),

    create: (input) =>
      attempt(async () => {
        const result = await client.POST(COLLECTION, { body: body(input) })
        return singleResult(
          result,
          201,
          OPERATION_ERRORS.createWithReference,
          toMachine,
          REFERENCE_CONFLICTS,
        )
      }),

    update: (id, input) =>
      attempt(async () => {
        const result = await client.PUT(ITEM, {
          params: { path: { machine_id: id } },
          body: body(input),
        })
        return singleResult(
          result,
          200,
          OPERATION_ERRORS.update,
          toMachine,
          REFERENCE_CONFLICTS,
          id,
        )
      }),

    setStatus: (id, status) =>
      attempt(async () => {
        const result = await client.PUT(STATUS, {
          params: { path: { machine_id: id } },
          body: { status },
        })
        return singleResult(result, 200, OPERATION_ERRORS.setStatus, toMachine, [], id)
      }),

    listMachineRates: (id, { limit, offset }, signal) =>
      attempt(async (): Promise<ResourceResult<MachineRate[]>> => {
        const { data, error, response } = await client.GET(RATES, {
          params: { path: { machine_id: id }, query: { limit, offset } },
          signal,
        })
        if (response.status !== 200) {
          return resourceErrorFrom(response, error, OPERATION_ERRORS.listRates)
        }
        const items = toList(data as unknown, toMachineRate)
        return items && items.every((item) => item.machineId === id)
          ? { ok: true, value: items }
          : unexpected()
      }),

    getEffectiveMachineRate: (id, date, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(EFFECTIVE, {
          params: { path: { machine_id: id }, query: { date } },
          signal,
        })
        if (response.status !== 200) {
          return resourceErrorFrom(response, error, OPERATION_ERRORS.effectiveRate)
        }
        const value = toEffectiveRate(data as unknown, date, toMachineRate)
        return value &&
          (value.rate === null ||
            (value.rate.ownerKind === 'machine' && value.rate.machineId === id))
          ? { ok: true as const, value }
          : unexpected()
      }),

    addMachineRate: (id, idempotencyKey, request) =>
      attempt(async () => {
        const result = await client.POST(RATES, {
          params: { path: { machine_id: id }, header: { 'Idempotency-Key': idempotencyKey } },
          body: {
            depreciation_per_hour: request.depreciationPerHour,
            energy_per_hour: request.energyPerHour,
            maintenance_per_hour: request.maintenancePerHour,
            effective_from: request.effectiveFrom,
          },
        })
        return rate(result, 201, OPERATION_ERRORS.addRate, ADD_RATE_CONFLICTS, id)
      }),

    cancelMachineRate: (id, rateId) =>
      attempt(async () => {
        const result = await client.POST(CANCEL, {
          params: { path: { machine_id: id, rate_id: rateId } },
        })
        return rate(result, 200, OPERATION_ERRORS.cancelRate, CANCEL_RATE_CONFLICTS, id, rateId)
      }),
  }
}
