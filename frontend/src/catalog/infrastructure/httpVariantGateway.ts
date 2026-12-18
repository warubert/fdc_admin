import { createAuthorizedClient } from '../../api/client'
import type { paths as CatalogPaths } from '../../api/generated/catalog'
import type { CredentialStore } from '../../identity/application/ports'
import type { CatalogConflictReason } from '../domain/category'
import type { Variant, VariantInput, VariantOption, VariantStatus } from '../domain/variant'
import type { Result, VariantGateway } from '../application/ports'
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

export interface HttpVariantGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

// data-model.md → CatalogError (ampliado). O 409 de criar/editar lê `error.code` (ADR-016).
const LIST_ERRORS: StatusMap = { ...COMMON_ERRORS, 422: 'validation' }
const SAVE_ERRORS: StatusMap = { ...COMMON_ERRORS, 404: 'not_found', 422: 'validation' }
const ARCHIVE_ERRORS: StatusMap = { ...COMMON_ERRORS, 404: 'not_found', 409: 'conflict' }

const COLLECTION = '/api/v1/admin/catalog/products/{product_id}/variants'
const ITEM = '/api/v1/admin/catalog/products/{product_id}/variants/{variant_id}'
const ARCHIVE = '/api/v1/admin/catalog/variants/{variant_id}/archive'

const STATUSES: ReadonlySet<string> = new Set<VariantStatus>(['active', 'archived'])
const REASONS: ReadonlySet<string> = new Set<CatalogConflictReason>([
  'duplicate_sku',
  'duplicate_variant_combination',
])

interface VariantDto {
  id: string
  product_id: string
  sku: string
  options: VariantOption[]
  status: VariantStatus
}

const isOption = (value: unknown): value is VariantOption =>
  isRecord(value) && typeof value.name === 'string' && typeof value.value === 'string'

function isVariantDto(value: unknown): value is VariantDto {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.product_id === 'string' &&
    typeof value.sku === 'string' &&
    Array.isArray(value.options) &&
    value.options.every(isOption) &&
    typeof value.status === 'string' &&
    STATUSES.has(value.status)
  )
}

const toVariant = (dto: VariantDto): Variant => ({
  id: dto.id,
  productId: dto.product_id,
  sku: dto.sku,
  options: dto.options.map(({ name, value }) => ({ name, value })),
  status: dto.status,
})

const toBody = (input: VariantInput) => ({
  sku: input.sku,
  options: input.options.map(({ name, value }) => ({ name, value })),
})

/** Código refinado do conflito; ausente, desconhecido ou corpo inválido → sem `reason`. */
function conflictReason(body: unknown): CatalogConflictReason | undefined {
  if (!isRecord(body) || !isRecord(body.error)) return undefined
  const code = body.error.code
  return typeof code === 'string' && REASONS.has(code) ? (code as CatalogConflictReason) : undefined
}

/** Erro de criar/editar: em `409`, só o `error.code` do corpo decide o `reason`. */
function saveError(response: Response, body: unknown) {
  if (response.status !== 409) return errorFrom(response, SAVE_ERRORS)
  const reason = conflictReason(body)
  return failure(reason ? { kind: 'conflict', reason } : { kind: 'conflict' })
}

/**
 * Gateway de variantes sobre o cliente tipado autenticado. Só consultas são repetidas após
 * renovar a sessão; nada é registrado em log.
 */
export function createHttpVariantGateway(options: HttpVariantGatewayOptions): VariantGateway {
  const client = createAuthorizedClient<CatalogPaths>(options)

  return {
    list: (productId, { limit, offset }, signal) =>
      attempt(async (): Promise<Result<Variant[]>> => {
        const { data, response } = await client.GET(COLLECTION, {
          params: { path: { product_id: productId }, query: { limit, offset } },
          signal,
        })
        if (response.status !== 200) return errorFrom(response, LIST_ERRORS)
        const body: unknown = data
        if (!Array.isArray(body) || !body.every(isVariantDto))
          return failure({ kind: 'unexpected' })
        return { ok: true, value: body.map(toVariant) }
      }),

    create: (productId, input) =>
      attempt(async (): Promise<Result<{ id: string }>> => {
        const { data, error, response } = await client.POST(COLLECTION, {
          params: { path: { product_id: productId } },
          body: toBody(input),
        })
        if (response.status === 201) return created(data, response, SAVE_ERRORS)
        return saveError(response, error)
      }),

    update: (productId, variantId, input) =>
      attempt(async (): Promise<Result<void>> => {
        const { error, response } = await client.PUT(ITEM, {
          params: { path: { product_id: productId, variant_id: variantId } },
          body: toBody(input),
        })
        if (response.status === 204) return noContent(response, SAVE_ERRORS)
        return saveError(response, error)
      }),

    archive: (variantId) =>
      attempt(async () => {
        const { response } = await client.POST(ARCHIVE, {
          params: { path: { variant_id: variantId } },
        })
        return noContent(response, ARCHIVE_ERRORS)
      }),
  }
}
