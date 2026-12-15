import { createAuthorizedClient } from '../../api/client'
import type { paths as CatalogPaths } from '../../api/generated/catalog'
import type { CredentialStore } from '../../identity/application/ports'
import type { CatalogError, CatalogErrorKind, Category, CategoryInput } from '../domain/category'
import type { CategoryGateway, Result } from '../application/ports'

export interface HttpCategoryGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

/** Status documentados por operação; qualquer outro vira `unexpected`. */
type StatusMap = Partial<Record<number, CatalogErrorKind>>

const COMMON: StatusMap = { 401: 'unauthorized', 403: 'forbidden', 503: 'unavailable' }
const LIST_ERRORS: StatusMap = { ...COMMON, 422: 'validation' }
const CREATE_ERRORS: StatusMap = { ...COMMON, 404: 'not_found', 409: 'conflict', 422: 'validation' }
const UPDATE_ERRORS: StatusMap = CREATE_ERRORS
const REMOVE_ERRORS: StatusMap = { ...COMMON, 404: 'not_found', 409: 'conflict' }

const COLLECTION = '/api/v1/admin/catalog/categories'
const ITEM = '/api/v1/admin/catalog/categories/{category_id}'

const failure = (kind: CatalogErrorKind): { ok: false; error: CatalogError } => ({
  ok: false,
  error: { kind },
})

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

interface CategoryDto {
  id: string
  name: string
  slug: string
  parent_category_id: string | null
}

function isCategoryDto(value: unknown): value is CategoryDto {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.slug === 'string' &&
    (value.parent_category_id === null || typeof value.parent_category_id === 'string')
  )
}

const toCategory = (dto: CategoryDto): Category => ({
  id: dto.id,
  name: dto.name,
  slug: dto.slug,
  parentId: dto.parent_category_id,
})

const toBody = (input: CategoryInput) => ({
  name: input.name,
  slug: input.slug,
  parent_category_id: input.parentId,
})

const errorFrom = (response: Response, map: StatusMap) =>
  failure(map[response.status] ?? 'unexpected')

async function attempt<T>(run: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await run()
  } catch (error) {
    // Falha de transporte do fetch é TypeError; cancelamento é descartado pelo thunk.
    if (error instanceof TypeError) return failure('network')
    return failure('unexpected')
  }
}

const noContent = (response: Response, map: StatusMap): Result<void> =>
  response.status === 204 ? { ok: true, value: undefined } : errorFrom(response, map)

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
        if (!Array.isArray(body) || !body.every(isCategoryDto)) return failure('unexpected')
        return { ok: true, value: body.map(toCategory) }
      }),

    create: (input) =>
      attempt(async (): Promise<Result<{ id: string }>> => {
        const { data, response } = await client.POST(COLLECTION, { body: toBody(input) })
        if (response.status !== 201) return errorFrom(response, CREATE_ERRORS)
        const body: unknown = data
        if (!isRecord(body) || typeof body.id !== 'string') return failure('unexpected')
        return { ok: true, value: { id: body.id } }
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
