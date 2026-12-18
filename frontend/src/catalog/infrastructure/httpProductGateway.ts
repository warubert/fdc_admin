import { createAuthorizedClient } from '../../api/client'
import type { paths as CatalogPaths } from '../../api/generated/catalog'
import type { CredentialStore } from '../../identity/application/ports'
import type { Category } from '../domain/category'
import type { Product, ProductInput, ProductStatus } from '../domain/product'
import type { ProductGateway, Result } from '../application/ports'
import {
  attempt,
  COMMON_ERRORS,
  created,
  errorFrom,
  failure,
  isRecord,
  noContent,
  type StatusMap,
} from './catalogHttp'
import { isCategoryDto, toCategory } from './categoryDto'

export interface HttpProductGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

// data-model.md → CatalogError (ampliado).
const LIST_ERRORS: StatusMap = { ...COMMON_ERRORS, 422: 'validation' }
const READ_ERRORS: StatusMap = { ...COMMON_ERRORS, 404: 'not_found' }
const CREATE_ERRORS: StatusMap = { ...COMMON_ERRORS, 409: 'conflict', 422: 'validation' }
const UPDATE_ERRORS: StatusMap = { ...CREATE_ERRORS, 404: 'not_found' }
const ACTIVATE_ERRORS: StatusMap = { ...READ_ERRORS, 422: 'validation' }
const ARCHIVE_ERRORS: StatusMap = READ_ERRORS
const REPLACE_CATEGORIES_ERRORS: StatusMap = { ...READ_ERRORS, 422: 'validation' }

const COLLECTION = '/api/v1/admin/catalog/products'
const ITEM = '/api/v1/admin/catalog/products/{product_id}'
const ACTIVATE = '/api/v1/admin/catalog/products/{product_id}/activate'
const ARCHIVE = '/api/v1/admin/catalog/products/{product_id}/archive'
const CATEGORIES = '/api/v1/admin/catalog/products/{product_id}/categories'

const STATUSES: ReadonlySet<string> = new Set<ProductStatus>(['draft', 'active', 'archived'])

interface ProductDto {
  id: string
  name: string
  slug: string
  status: ProductStatus
  variant_count: number
}

function isProductDto(value: unknown): value is ProductDto {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.slug === 'string' &&
    typeof value.status === 'string' &&
    STATUSES.has(value.status) &&
    Number.isInteger(value.variant_count)
  )
}

const toProduct = (dto: ProductDto): Product => ({
  id: dto.id,
  name: dto.name,
  slug: dto.slug,
  status: dto.status,
  activeVariantCount: dto.variant_count,
})

const toBody = (input: ProductInput) => ({ name: input.name, slug: input.slug })

const unexpected = () => failure({ kind: 'unexpected' })

/**
 * Gateway de produtos sobre o cliente tipado autenticado. Só consultas são repetidas após
 * renovar a sessão; nada é registrado em log.
 */
export function createHttpProductGateway(options: HttpProductGatewayOptions): ProductGateway {
  const client = createAuthorizedClient<CatalogPaths>(options)
  const path = (id: string) => ({ params: { path: { product_id: id } } })

  return {
    list: ({ limit, offset, status }, signal) =>
      attempt(async (): Promise<Result<Product[]>> => {
        const { data, response } = await client.GET(COLLECTION, {
          params: { query: status ? { limit, offset, status } : { limit, offset } },
          signal,
        })
        if (response.status !== 200) return errorFrom(response, LIST_ERRORS)
        const body: unknown = data
        if (!Array.isArray(body) || !body.every(isProductDto)) return unexpected()
        return { ok: true, value: body.map(toProduct) }
      }),

    get: (id, signal) =>
      attempt(async (): Promise<Result<Product>> => {
        const { data, response } = await client.GET(ITEM, { ...path(id), signal })
        if (response.status !== 200) return errorFrom(response, READ_ERRORS)
        const body: unknown = data
        if (!isProductDto(body)) return unexpected()
        return { ok: true, value: toProduct(body) }
      }),

    create: (input) =>
      attempt(async () => {
        const { data, response } = await client.POST(COLLECTION, { body: toBody(input) })
        return created(data, response, CREATE_ERRORS)
      }),

    update: (id, input) =>
      attempt(async () => {
        const { response } = await client.PUT(ITEM, { ...path(id), body: toBody(input) })
        return noContent(response, UPDATE_ERRORS)
      }),

    activate: (id) =>
      attempt(async () => {
        const { response } = await client.POST(ACTIVATE, path(id))
        return noContent(response, ACTIVATE_ERRORS)
      }),

    archive: (id) =>
      attempt(async () => {
        const { response } = await client.POST(ARCHIVE, path(id))
        return noContent(response, ARCHIVE_ERRORS)
      }),

    listCategories: (id, signal) =>
      attempt(async (): Promise<Result<Category[]>> => {
        const { data, response } = await client.GET(CATEGORIES, { ...path(id), signal })
        if (response.status !== 200) return errorFrom(response, READ_ERRORS)
        const body: unknown = data
        if (!Array.isArray(body) || !body.every(isCategoryDto)) return unexpected()
        return { ok: true, value: body.map(toCategory) }
      }),

    replaceCategories: (id, categoryIds) =>
      attempt(async () => {
        const { response } = await client.PUT(CATEGORIES, {
          ...path(id),
          body: { category_ids: [...categoryIds] },
        })
        return noContent(response, REPLACE_CATEGORIES_ERRORS)
      }),
  }
}
