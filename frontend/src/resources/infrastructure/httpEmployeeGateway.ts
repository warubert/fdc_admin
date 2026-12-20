import { createAuthorizedClient } from '../../api/client'
import type { paths as ResourcesPaths } from '../../api/generated/resources'
import type { CredentialStore } from '../../identity/application/ports'
import type { EmployeeGateway } from '../application/ports'
import type { Employee } from '../domain/resource'
import type { ResourceConflictReason } from '../domain/resourceError'
import { toEmployee, toList } from './resourceDto'
import {
  attempt,
  OPERATION_ERRORS,
  resourceErrorFrom,
  singleResult,
  unexpected,
  type ResourceResult,
} from './resourcesHttp'

export interface HttpEmployeeGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

const COLLECTION = '/api/v1/admin/resources/employees'
const ITEM = '/api/v1/admin/resources/employees/{employee_id}'
const STATUS = '/api/v1/admin/resources/employees/{employee_id}/status'

const CONFLICTS: readonly ResourceConflictReason[] = [
  'duplicate_registration_code',
  'inactive_reference',
]

/**
 * Gateway de colaboradores (dados pessoais) sobre o cliente tipado. Escritas nunca são repetidas;
 * nome e matrícula nunca são registrados em log nem em erros.
 */
export function createHttpEmployeeGateway(options: HttpEmployeeGatewayOptions): EmployeeGateway {
  const client = createAuthorizedClient<ResourcesPaths>(options)
  const body = (input: {
    name: string
    jobFunctionId: string
    registrationCode: string | null
  }) => ({
    name: input.name,
    job_function_id: input.jobFunctionId,
    registration_code: input.registrationCode,
  })

  return {
    list: ({ limit, offset, status }, signal) =>
      attempt(async (): Promise<ResourceResult<Employee[]>> => {
        const { data, error, response } = await client.GET(COLLECTION, {
          params: { query: { limit, offset, ...(status ? { status } : {}) } },
          signal,
        })
        if (response.status !== 200) {
          return resourceErrorFrom(response, error, OPERATION_ERRORS.list)
        }
        const items = toList(data as unknown, toEmployee)
        return items ? { ok: true, value: items } : unexpected()
      }),

    get: (id, signal) =>
      attempt(async () => {
        const result = await client.GET(ITEM, { params: { path: { employee_id: id } }, signal })
        return singleResult(result, 200, OPERATION_ERRORS.get, toEmployee, [], id)
      }),

    create: (input) =>
      attempt(async () => {
        const result = await client.POST(COLLECTION, { body: body(input) })
        return singleResult(
          result,
          201,
          OPERATION_ERRORS.createWithReference,
          toEmployee,
          CONFLICTS,
        )
      }),

    update: (id, input) =>
      attempt(async () => {
        const result = await client.PUT(ITEM, {
          params: { path: { employee_id: id } },
          body: body(input),
        })
        return singleResult(result, 200, OPERATION_ERRORS.update, toEmployee, CONFLICTS, id)
      }),

    setStatus: (id, status) =>
      attempt(async () => {
        const result = await client.PUT(STATUS, {
          params: { path: { employee_id: id } },
          body: { status },
        })
        return singleResult(result, 200, OPERATION_ERRORS.setStatus, toEmployee, [], id)
      }),
  }
}
