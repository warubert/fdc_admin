import { createAuthorizedClient } from '../../api/client'
import type { paths as MaterialsPaths } from '../../api/generated/materials'
import type { CredentialStore } from '../../identity/application/ports'
import {
  attempt,
  COMMON_ERRORS,
  errorFrom,
  failure,
  noContent,
  type StatusMap,
} from '../../catalog/infrastructure/catalogHttp'
import type { MaterialGateway, Result } from '../application/ports'
import type { Conversion } from '../domain/conversion'
import type { Material, MaterialDetails } from '../domain/material'
import type { Unit } from '../domain/unit'
import { toConversion, toList, toMaterial, toMaterialDetails, toUnit } from './materialDto'

export interface HttpMaterialGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

// contracts/materials-gateways.md; `503` entra por `COMMON_ERRORS` (decisão D6). Qualquer
// outro status vira `unexpected`.
const UNITS_ERRORS: StatusMap = { ...COMMON_ERRORS }
const LIST_ERRORS: StatusMap = { ...COMMON_ERRORS, 422: 'validation' }
const GET_ERRORS: StatusMap = { ...COMMON_ERRORS, 404: 'not_found' }
const WRITE_ERRORS: StatusMap = { ...GET_ERRORS, 422: 'validation' }
const STATUS_ERRORS: StatusMap = GET_ERRORS
const UNIT_COST_ERRORS: StatusMap = WRITE_ERRORS
const ADD_CONVERSION_ERRORS: StatusMap = { ...WRITE_ERRORS, 409: 'conflict' }
const REMOVE_CONVERSION_ERRORS: StatusMap = { ...GET_ERRORS, 409: 'conflict' }

const UNITS = '/api/v1/admin/materials/units'
const COLLECTION = '/api/v1/admin/materials'
const ITEM = '/api/v1/admin/materials/{material_id}'
const STATUS = '/api/v1/admin/materials/{material_id}/status'
const UNIT_COST = '/api/v1/admin/materials/{material_id}/unit-cost'
const CONVERSIONS = '/api/v1/admin/materials/{material_id}/conversions'
const CONVERSION = '/api/v1/admin/materials/{material_id}/conversions/{unit_code}'

function details(
  data: unknown,
  response: Response,
  expected: number,
  map: StatusMap,
  expectedId?: string,
): Result<MaterialDetails> {
  if (response.status !== expected) return errorFrom(response, map)
  const value = toMaterialDetails(data, expectedId)
  return value ? { ok: true, value } : failure({ kind: 'unexpected' })
}

/**
 * Gateway de materiais sobre o cliente tipado autenticado. Só as consultas são repetidas após
 * renovar a sessão; as mutações nunca são repetidas. Nada é registrado em log.
 */
export function createHttpMaterialGateway(options: HttpMaterialGatewayOptions): MaterialGateway {
  const client = createAuthorizedClient<MaterialsPaths>(options)

  return {
    listUnits: (signal) =>
      attempt(async (): Promise<Result<Unit[]>> => {
        const { data, response } = await client.GET(UNITS, { signal })
        if (response.status !== 200) return errorFrom(response, UNITS_ERRORS)
        const items = toList(data as unknown, toUnit)
        return items ? { ok: true, value: items } : failure({ kind: 'unexpected' })
      }),

    list: ({ limit, offset, status }, signal) =>
      attempt(async (): Promise<Result<Material[]>> => {
        const { data, response } = await client.GET(COLLECTION, {
          params: { query: { limit, offset, ...(status ? { status } : {}) } },
          signal,
        })
        if (response.status !== 200) return errorFrom(response, LIST_ERRORS)
        const items = toList(data as unknown, toMaterial)
        return items ? { ok: true, value: items } : failure({ kind: 'unexpected' })
      }),

    get: (id, signal) =>
      attempt(async () => {
        const { data, response } = await client.GET(ITEM, {
          params: { path: { material_id: id } },
          signal,
        })
        return details(data, response, 200, GET_ERRORS, id)
      }),

    create: (input) =>
      attempt(async () => {
        const { data, response } = await client.POST(COLLECTION, {
          body: { name: input.name, category_id: input.categoryId, base_unit: input.baseUnit },
        })
        return details(data, response, 201, WRITE_ERRORS)
      }),

    update: (id, input) =>
      attempt(async () => {
        const { data, response } = await client.PUT(ITEM, {
          params: { path: { material_id: id } },
          body: { name: input.name, category_id: input.categoryId },
        })
        return details(data, response, 200, WRITE_ERRORS)
      }),

    setStatus: (id, status) =>
      attempt(async () => {
        const { data, response } = await client.PUT(STATUS, {
          params: { path: { material_id: id } },
          body: { status },
        })
        return details(data, response, 200, STATUS_ERRORS)
      }),

    setUnitCost: (id, unitCost) =>
      attempt(async () => {
        const { response } = await client.PUT(UNIT_COST, {
          params: { path: { material_id: id } },
          body: { unit_cost: unitCost },
        })
        return noContent(response, UNIT_COST_ERRORS)
      }),

    addConversion: (id, unitCode) =>
      attempt(async (): Promise<Result<Conversion>> => {
        const { data, response } = await client.POST(CONVERSIONS, {
          params: { path: { material_id: id } },
          body: { unit_code: unitCode },
        })
        if (response.status !== 201) return errorFrom(response, ADD_CONVERSION_ERRORS)
        const value = toConversion(data)
        return value ? { ok: true, value } : failure({ kind: 'unexpected' })
      }),

    removeConversion: (id, unitCode) =>
      attempt(async () => {
        const { response } = await client.DELETE(CONVERSION, {
          params: { path: { material_id: id, unit_code: unitCode } },
        })
        return noContent(response, REMOVE_CONVERSION_ERRORS)
      }),
  }
}
