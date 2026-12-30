import { createAuthorizedClient } from '../../api/client'
import type { components, paths as CatalogPaths } from '../../api/generated/catalog'
import type { CredentialStore } from '../../identity/application/ports'
import type { CatalogErrorReason, Category } from '../domain/category'
import { isAmount } from '../domain/money'
import type { Product, ProductInput, ProductPackage, ProductStatus } from '../domain/product'
import type { ProductGateway, Result } from '../application/ports'
import {
  attempt,
  COMMON_ERRORS,
  created,
  errorFrom,
  errorWithCode,
  failure,
  isRecord,
  noContent,
  type StatusMap,
} from './catalogHttp'
import { isCategoryDto, toCategory } from './categoryDto'
import { toPhotoField } from '../../media/infrastructure/entityPhotoDto'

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
/** `409` de criar/editar: o preço que falta numa variante ativa; o resto é slug (`conflict`). */
const SAVE_REASONS: ReadonlySet<CatalogErrorReason> = new Set(['active_variant_needs_price'])
/** `422` da ativação: falta preço; o resto é falta de variante ativa. */
const ACTIVATE_REASONS: ReadonlySet<CatalogErrorReason> = new Set(['product_needs_price'])

type PackageDto = components['schemas']['ProductPackage']

interface ProductDto {
  id: string
  name: string
  slug: string
  description: string | null
  price: string | null
  status: ProductStatus
  variant_count: number
  photo: unknown
  requires_height: boolean
  package: PackageDto | null
}

const isPackageDto = (value: unknown): value is PackageDto =>
  isRecord(value) &&
  Number.isSafeInteger(value.weight_grams) &&
  Number.isSafeInteger(value.height_cm) &&
  Number.isSafeInteger(value.width_cm) &&
  Number.isSafeInteger(value.length_cm)

const toPackage = (dto: PackageDto): ProductPackage => ({
  weightGrams: dto.weight_grams,
  heightCm: dto.height_cm,
  widthCm: dto.width_cm,
  lengthCm: dto.length_cm,
})

const toPackageDto = (value: ProductPackage): PackageDto => ({
  weight_grams: value.weightGrams,
  height_cm: value.heightCm,
  width_cm: value.widthCm,
  length_cm: value.lengthCm,
})

function isProductDto(value: unknown): value is ProductDto {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.slug === 'string' &&
    (value.description === null || typeof value.description === 'string') &&
    (value.price === null || isAmount(value.price)) &&
    typeof value.status === 'string' &&
    STATUSES.has(value.status) &&
    Number.isInteger(value.variant_count) &&
    typeof value.requires_height === 'boolean' &&
    // Ausente é recusado: lido como `null`, a próxima edição apagaria as medidas.
    (value.package === null || isPackageDto(value.package)) &&
    toPhotoField(value.photo) !== undefined
  )
}

const toProduct = (dto: ProductDto): Product => ({
  id: dto.id,
  name: dto.name,
  slug: dto.slug,
  description: dto.description,
  price: dto.price,
  status: dto.status,
  activeVariantCount: dto.variant_count,
  // Já validado por `isProductDto`: nunca é `undefined` aqui.
  photo: toPhotoField(dto.photo) ?? null,
  requiresHeight: dto.requires_height,
  package: dto.package && toPackage(dto.package),
})

/**
 * Corpo completo: o `PUT` substitui tudo, então `description` e `price` vão sempre, e
 * `requires_height` também, porque ausente o backend grava `true`. `package`
 * ausente apagaria as medidas.
 */
const toBody = (input: ProductInput) => ({
  name: input.name,
  slug: input.slug,
  description: input.description,
  price: input.price,
  requires_height: input.requiresHeight,
  package: input.package && toPackageDto(input.package),
})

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
        const { data, error, response } = await client.POST(COLLECTION, { body: toBody(input) })
        if (response.status === 201) return created(data, response, CREATE_ERRORS)
        return errorWithCode(response, error, CREATE_ERRORS, SAVE_REASONS)
      }),

    update: (id, input) =>
      attempt(async () => {
        const { error, response } = await client.PUT(ITEM, { ...path(id), body: toBody(input) })
        if (response.status === 204) return noContent(response, UPDATE_ERRORS)
        return errorWithCode(response, error, UPDATE_ERRORS, SAVE_REASONS)
      }),

    activate: (id) =>
      attempt(async () => {
        const { error, response } = await client.POST(ACTIVATE, path(id))
        if (response.status === 204) return noContent(response, ACTIVATE_ERRORS)
        return errorWithCode(response, error, ACTIVATE_ERRORS, ACTIVATE_REASONS)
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
