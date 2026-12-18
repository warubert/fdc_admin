import { createAuthorizedClient } from '../../api/client'
import type { paths as CatalogPaths } from '../../api/generated/catalog'
import type { CredentialStore } from '../../identity/application/ports'
import type { Category, CategoryInput } from '../domain/category'
import type { CategoryGateway, Result } from '../application/ports'
import {
  attempt,
  COMMON_ERRORS,
  created,
  errorFrom,
  failure,
  noContent,
  type StatusMap,
} from './catalogHttp'
import { isCategoryDto, toCategory } from './categoryDto'

export interface HttpCategoryGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

const LIST_ERRORS: StatusMap = { ...COMMON_ERRORS, 422: 'validation' }
const CREATE_ERRORS: StatusMap = {
  ...COMMON_ERRORS,
  404: 'not_found',
  409: 'conflict',
  422: 'validation',
}
const UPDATE_ERRORS: StatusMap = CREATE_ERRORS
const REMOVE_ERRORS: StatusMap = { ...COMMON_ERRORS, 404: 'not_found', 409: 'conflict' }

const COLLECTION = '/api/v1/admin/catalog/categories'
const ITEM = '/api/v1/admin/catalog/categories/{category_id}'

const toBody = (input: CategoryInput) => ({
  name: input.name,
  slug: input.slug,
  parent_category_id: input.parentId,
})

/**
 * Gateway de categorias sobre o cliente tipado autenticado. Só consultas são repetidas após
 * renovar a sessão; nada é registrado em log.
 */
export function createHttpCategoryGateway(options: HttpCategoryGatewayOptions): CategoryGateway {
  const client = createAuthorizedClient<CatalogPaths>(options)

  return {
    list: ({ limit, offset }, signal) =>
      attempt(async (): Promise<Result<Category[]>> => {
        const { data, response } = await client.GET(COLLECTION, {
          params: { query: { limit, offset } },
          signal,
        })
        if (response.status !== 200) return errorFrom(response, LIST_ERRORS)
        const body: unknown = data
        if (!Array.isArray(body) || !body.every(isCategoryDto))
          return failure({ kind: 'unexpected' })
        return { ok: true, value: body.map(toCategory) }
      }),

    create: (input) =>
      attempt(async () => {
        const { data, response } = await client.POST(COLLECTION, { body: toBody(input) })
        return created(data, response, CREATE_ERRORS)
      }),

    update: (id, input) =>
      attempt(async () => {
        const { response } = await client.PUT(ITEM, {
          params: { path: { category_id: id } },
          body: toBody(input),
        })
        return noContent(response, UPDATE_ERRORS)
      }),

    remove: (id) =>
      attempt(async () => {
        const { response } = await client.DELETE(ITEM, { params: { path: { category_id: id } } })
        return noContent(response, REMOVE_ERRORS)
      }),
  }
}
