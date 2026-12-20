import { createAuthorizedClient } from '../../api/client'
import type { paths as ResourcesPaths } from '../../api/generated/resources'
import type { CredentialStore } from '../../identity/application/ports'
import type { StatusMap } from '../../catalog/infrastructure/catalogHttp'
import type { WorkCenterGateway } from '../application/ports'
import type { LaborRate } from '../domain/rate'
import type { WorkCenter } from '../domain/resource'
import { toEffectiveRate, toLaborRate, toList, toWorkCenter } from './resourceDto'
import {
  ADD_RATE_CONFLICTS,
  attempt,
  CANCEL_RATE_CONFLICTS,
  OPERATION_ERRORS,
  resourceErrorFrom,
  unexpected,
  type ResourceResult,
} from './resourcesHttp'

export interface HttpWorkCenterGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

const COLLECTION = '/api/v1/admin/resources/work-centers'
const ITEM = '/api/v1/admin/resources/work-centers/{work_center_id}'
const STATUS = '/api/v1/admin/resources/work-centers/{work_center_id}/status'

const RATES = '/api/v1/admin/resources/work-centers/{work_center_id}/labor-rates'
const EFFECTIVE = '/api/v1/admin/resources/work-centers/{work_center_id}/labor-rates/effective'
const CANCEL = '/api/v1/admin/resources/work-centers/{work_center_id}/labor-rates/{rate_id}/cancel'

const DUPLICATE_CODE = ['duplicate_code'] as const

function single(
  data: unknown,
  error: unknown,
  response: Response,
  expected: number,
  map: StatusMap,
  expectedId?: string,
): ResourceResult<WorkCenter> {
  if (response.status !== expected) {
    return resourceErrorFrom(response, error, map, DUPLICATE_CODE)
  }
  const value = toWorkCenter(data)
  if (!value || (expectedId !== undefined && value.id !== expectedId)) return unexpected()
  return { ok: true, value }
}

function rate(
  data: unknown,
  error: unknown,
  response: Response,
  expected: number,
  map: StatusMap,
  conflicts: Parameters<typeof resourceErrorFrom>[3],
  ownerId: string,
  rateId?: string,
): ResourceResult<LaborRate> {
  if (response.status !== expected) return resourceErrorFrom(response, error, map, conflicts)
  const value = toLaborRate(data)
  if (!value || value.workCenterId !== ownerId || (rateId !== undefined && value.id !== rateId)) {
    return unexpected()
  }
  return { ok: true, value }
}

/**
 * Gateway de centros de trabalho sobre o cliente tipado autenticado. Só as consultas são
 * repetidas após renovar a sessão; as escritas nunca são repetidas. Nada é registrado em log.
 */
export function createHttpWorkCenterGateway(
  options: HttpWorkCenterGatewayOptions,
): WorkCenterGateway {
  const client = createAuthorizedClient<ResourcesPaths>(options)

  return {
    list: ({ limit, offset, status }, signal) =>
      attempt(async (): Promise<ResourceResult<WorkCenter[]>> => {
        const { data, error, response } = await client.GET(COLLECTION, {
          params: { query: { limit, offset, ...(status ? { status } : {}) } },
          signal,
        })
        if (response.status !== 200) {
          return resourceErrorFrom(response, error, OPERATION_ERRORS.list)
        }
        const items = toList(data as unknown, toWorkCenter)
        return items ? { ok: true, value: items } : unexpected()
      }),

    get: (id, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(ITEM, {
          params: { path: { work_center_id: id } },
          signal,
        })
        return single(data, error, response, 200, OPERATION_ERRORS.get, id)
      }),

    create: (input) =>
      attempt(async () => {
        const { data, error, response } = await client.POST(COLLECTION, {
          body: { name: input.name, code: input.code, description: input.description },
        })
        return single(data, error, response, 201, OPERATION_ERRORS.create)
      }),

    update: (id, input) =>
      attempt(async () => {
        const { data, error, response } = await client.PUT(ITEM, {
          params: { path: { work_center_id: id } },
          body: { name: input.name, code: input.code, description: input.description },
        })
        return single(data, error, response, 200, OPERATION_ERRORS.update, id)
      }),

    setStatus: (id, status) =>
      attempt(async () => {
        const { data, error, response } = await client.PUT(STATUS, {
          params: { path: { work_center_id: id } },
          body: { status },
        })
        return single(data, error, response, 200, OPERATION_ERRORS.setStatus, id)
      }),

    listLaborRates: (id, { limit, offset }, signal) =>
      attempt(async (): Promise<ResourceResult<LaborRate[]>> => {
        const { data, error, response } = await client.GET(RATES, {
          params: { path: { work_center_id: id }, query: { limit, offset } },
          signal,
        })
        if (response.status !== 200) {
          return resourceErrorFrom(response, error, OPERATION_ERRORS.listRates)
        }
        const items = toList(data as unknown, toLaborRate)
        return items && items.every((item) => item.workCenterId === id)
          ? { ok: true, value: items }
          : unexpected()
      }),

    getEffectiveLaborRate: (id, date, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(EFFECTIVE, {
          params: { path: { work_center_id: id }, query: { date } },
          signal,
        })
        if (response.status !== 200) {
          return resourceErrorFrom(response, error, OPERATION_ERRORS.effectiveRate)
        }
        const value = toEffectiveRate(data as unknown, date, toLaborRate)
        return value &&
          (value.rate === null || value.rate.ownerKind === 'work_center') &&
          (value.rate === null || value.rate.workCenterId === id)
          ? { ok: true as const, value }
          : unexpected()
      }),

    addLaborRate: (id, idempotencyKey, request) =>
      attempt(async () => {
        const { data, error, response } = await client.POST(RATES, {
          params: {
            path: { work_center_id: id },
            header: { 'Idempotency-Key': idempotencyKey },
          },
          body: { hourly_rate: request.hourlyRate, effective_from: request.effectiveFrom },
        })
        return rate(data, error, response, 201, OPERATION_ERRORS.addRate, ADD_RATE_CONFLICTS, id)
      }),

    cancelLaborRate: (id, rateId) =>
      attempt(async () => {
        const { data, error, response } = await client.POST(CANCEL, {
          params: { path: { work_center_id: id, rate_id: rateId } },
        })
        return rate(
          data,
          error,
          response,
          200,
          OPERATION_ERRORS.cancelRate,
          CANCEL_RATE_CONFLICTS,
          id,
          rateId,
        )
      }),
  }
}
