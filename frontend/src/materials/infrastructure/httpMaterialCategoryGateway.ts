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
import type { MaterialCategoryGateway, Result } from '../application/ports'
import type { MaterialCategory } from '../domain/materialCategory'
import { toList, toMaterialCategory } from './materialDto'

export interface HttpMaterialCategoryGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

// contracts/materials-gateways.md; `503` entra por `COMMON_ERRORS` (decisão D6).
const LIST_ERRORS: StatusMap = { ...COMMON_ERRORS, 422: 'validation' }
const CREATE_ERRORS: StatusMap = { ...COMMON_ERRORS, 409: 'conflict', 422: 'validation' }
const RENAME_ERRORS: StatusMap = { ...CREATE_ERRORS, 404: 'not_found' }
const REMOVE_ERRORS: StatusMap = { ...COMMON_ERRORS, 404: 'not_found', 409: 'conflict' }

const COLLECTION = '/api/v1/admin/materials/categories'
const ITEM = '/api/v1/admin/materials/categories/{category_id}'

/** Gateway de categorias de material sobre o cliente tipado autenticado; nada é logado. */
export function createHttpMaterialCategoryGateway(
  options: HttpMaterialCategoryGatewayOptions,
): MaterialCategoryGateway {
  const client = createAuthorizedClient<MaterialsPaths>(options)

  const single = (
    data: unknown,
    response: Response,
    expected: number,
    map: StatusMap,
  ): Result<MaterialCategory> => {
    if (response.status !== expected) return errorFrom(response, map)
    const category = toMaterialCategory(data)
    return category ? { ok: true, value: category } : failure({ kind: 'unexpected' })
  }

  return {
    list: ({ limit, offset }, signal) =>
      attempt(async (): Promise<Result<MaterialCategory[]>> => {
        const { data, response } = await client.GET(COLLECTION, {
          params: { query: { limit, offset } },
          signal,
        })
        if (response.status !== 200) return errorFrom(response, LIST_ERRORS)
        const items = toList(data as unknown, toMaterialCategory)
        return items ? { ok: true, value: items } : failure({ kind: 'unexpected' })
      }),

    create: (input) =>
      attempt(async () => {
        const { data, response } = await client.POST(COLLECTION, { body: { name: input.name } })
        return single(data, response, 201, CREATE_ERRORS)
      }),

    rename: (id, input) =>
      attempt(async () => {
        const { data, response } = await client.PUT(ITEM, {
          params: { path: { category_id: id } },
          body: { name: input.name },
        })
        return single(data, response, 200, RENAME_ERRORS)
      }),

    remove: (id) =>
      attempt(async () => {
        const { response } = await client.DELETE(ITEM, { params: { path: { category_id: id } } })
        return noContent(response, REMOVE_ERRORS)
      }),
  }
}
