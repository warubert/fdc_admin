import { createAuthorizedClient } from '../../api/client'
import type { paths as ResourcesPaths } from '../../api/generated/resources'
import type { CredentialStore } from '../../identity/application/ports'
import type { JobFunctionGateway } from '../application/ports'
import type { JobFunction } from '../domain/resource'
import type { ResourceConflictReason } from '../domain/resourceError'
import { toJobFunction, toList } from './resourceDto'
import {
  attempt,
  OPERATION_ERRORS,
  resourceErrorFrom,
  singleResult,
  unexpected,
  type ResourceResult,
} from './resourcesHttp'

export interface HttpJobFunctionGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

const COLLECTION = '/api/v1/admin/resources/job-functions'
const ITEM = '/api/v1/admin/resources/job-functions/{job_function_id}'
const STATUS = '/api/v1/admin/resources/job-functions/{job_function_id}/status'

const CONFLICTS: readonly ResourceConflictReason[] = ['duplicate_name']

/** Gateway de funções sobre o cliente tipado; escritas nunca são repetidas. Sem logs. */
export function createHttpJobFunctionGateway(
  options: HttpJobFunctionGatewayOptions,
): JobFunctionGateway {
  const client = createAuthorizedClient<ResourcesPaths>(options)

  return {
    list: ({ limit, offset, status }, signal) =>
      attempt(async (): Promise<ResourceResult<JobFunction[]>> => {
        const { data, error, response } = await client.GET(COLLECTION, {
          params: { query: { limit, offset, ...(status ? { status } : {}) } },
          signal,
        })
        if (response.status !== 200) {
          return resourceErrorFrom(response, error, OPERATION_ERRORS.list)
        }
        const items = toList(data as unknown, toJobFunction)
        return items ? { ok: true, value: items } : unexpected()
      }),

    get: (id, signal) =>
      attempt(async () => {
        const result = await client.GET(ITEM, {
          params: { path: { job_function_id: id } },
          signal,
        })
        return singleResult(result, 200, OPERATION_ERRORS.get, toJobFunction, [], id)
      }),

    create: (input) =>
      attempt(async () => {
        const result = await client.POST(COLLECTION, { body: { name: input.name } })
        return singleResult(result, 201, OPERATION_ERRORS.create, toJobFunction, CONFLICTS)
      }),

    update: (id, input) =>
      attempt(async () => {
        const result = await client.PUT(ITEM, {
          params: { path: { job_function_id: id } },
          body: { name: input.name },
        })
        return singleResult(result, 200, OPERATION_ERRORS.update, toJobFunction, CONFLICTS, id)
      }),

    setStatus: (id, status) =>
      attempt(async () => {
        const result = await client.PUT(STATUS, {
          params: { path: { job_function_id: id } },
          body: { status },
        })
        return singleResult(result, 200, OPERATION_ERRORS.setStatus, toJobFunction, [], id)
      }),
  }
}
