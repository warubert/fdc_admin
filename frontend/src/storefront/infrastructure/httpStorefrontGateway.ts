import { createAuthorizedClient } from '../../api/client'
import type { components, paths as StorefrontPaths } from '../../api/generated/storefront'
import {
  COMMON_ERRORS,
  errorCode,
  isRecord,
  type StatusMap,
} from '../../catalog/infrastructure/catalogHttp'
import type { CredentialStore } from '../../identity/application/ports'
import type { PublishedPage, Result, StorefrontGateway } from '../application/ports'
import type {
  ProductPublication,
  PublicationCatalogStatus,
  PublishedProduct,
  StorefrontError,
} from '../domain/publication'

export interface HttpStorefrontGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

type StateDto = components['schemas']['ProductPublicationState']
type ViewDto = components['schemas']['ProductPublicationView']
type Reason = NonNullable<StorefrontError['reason']>

const READ_ERRORS: StatusMap = { ...COMMON_ERRORS, 404: 'not_found', 422: 'validation' }
const MUTATION_ERRORS: StatusMap = { ...READ_ERRORS, 409: 'conflict' }
const LIST_ERRORS: StatusMap = { ...COMMON_ERRORS, 422: 'validation' }

const NOT_PUBLISHABLE: ReadonlySet<Reason> = new Set(['product_not_publishable'])
const INVALID_TRANSITION: ReadonlySet<Reason> = new Set(['invalid_transition'])

const PRODUCTS = '/api/v1/admin/storefront/products'
const PRODUCT = '/api/v1/admin/storefront/products/{product_id}'
const PUBLISH = '/api/v1/admin/storefront/products/{product_id}/publish'
const UNPUBLISH = '/api/v1/admin/storefront/products/{product_id}/unpublish'

const STATUSES: ReadonlySet<unknown> = new Set<PublicationCatalogStatus>([
  'draft',
  'active',
  'archived',
])

const unexpected = { ok: false, error: { kind: 'unexpected' } } as const

const isStateDto = (value: unknown): value is StateDto =>
  isRecord(value) &&
  typeof value.product_id === 'string' &&
  typeof value.published === 'boolean' &&
  (value.published_at === null ? !value.published : Number.isSafeInteger(value.published_at)) &&
  STATUSES.has(value.catalog_status) &&
  typeof value.visible === 'boolean'

const isViewDto = (value: unknown): value is ViewDto =>
  isRecord(value) &&
  typeof value.product_id === 'string' &&
  typeof value.name === 'string' &&
  typeof value.slug === 'string' &&
  STATUSES.has(value.catalog_status) &&
  Number.isSafeInteger(value.published_at) &&
  typeof value.visible === 'boolean'

const toPublication = (dto: StateDto): ProductPublication => ({
  productId: dto.product_id,
  published: dto.published,
  publishedAt: dto.published_at,
  catalogStatus: dto.catalog_status,
  visible: dto.visible,
})

const toPublished = (dto: ViewDto): PublishedProduct => ({
  productId: dto.product_id,
  name: dto.name,
  slug: dto.slug,
  catalogStatus: dto.catalog_status,
  publishedAt: dto.published_at as number,
  visible: dto.visible,
})

async function attempt<T>(run: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await run()
  } catch (error) {
    // Falha de transporte do fetch é TypeError; cancelamento é descartado pelo thunk.
    return { ok: false, error: { kind: error instanceof TypeError ? 'network' : 'unexpected' } }
  }
}

/** O código refinado do corpo só vale quando é conhecido para a operação. */
function failureFrom(
  response: Response,
  map: StatusMap,
  body?: unknown,
  known?: ReadonlySet<Reason>,
): Result<never> {
  const kind = map[response.status] ?? 'unexpected'
  const reason = known && kind !== 'unexpected' ? errorCode(body, known) : undefined
  return { ok: false, error: reason ? { kind, reason } : { kind } }
}

function publicationResult(
  data: unknown,
  error: unknown,
  response: Response,
  map: StatusMap,
  known?: ReadonlySet<Reason>,
): Result<ProductPublication> {
  if (response.status !== 200) return failureFrom(response, map, error, known)
  return isStateDto(data) ? { ok: true, value: toPublication(data) } : unexpected
}

/**
 * Gateway da publicação sobre o cliente tipado autenticado. Só as consultas são repetidas após
 * renovar a sessão; nada é registrado em log.
 */
export function createHttpStorefrontGateway(
  options: HttpStorefrontGatewayOptions,
): StorefrontGateway {
  const client = createAuthorizedClient<StorefrontPaths>(options)

  return {
    getPublication: (productId, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(PRODUCT, {
          params: { path: { product_id: productId } },
          signal,
        })
        return publicationResult(data, error, response, READ_ERRORS)
      }),

    publish: (productId) =>
      attempt(async () => {
        const { data, error, response } = await client.POST(PUBLISH, {
          params: { path: { product_id: productId } },
        })
        return publicationResult(data, error, response, MUTATION_ERRORS, NOT_PUBLISHABLE)
      }),

    unpublish: (productId) =>
      attempt(async () => {
        const { data, error, response } = await client.POST(UNPUBLISH, {
          params: { path: { product_id: productId } },
        })
        return publicationResult(data, error, response, MUTATION_ERRORS, INVALID_TRANSITION)
      }),

    listPublished: (query, signal) =>
      attempt(async (): Promise<Result<PublishedPage>> => {
        const { data, response } = await client.GET(PRODUCTS, {
          params: { query: { limit: query.limit, offset: query.offset } },
          signal,
        })
        if (response.status !== 200) return failureFrom(response, LIST_ERRORS)
        const body: unknown = data
        if (
          !isRecord(body) ||
          typeof body.total !== 'number' ||
          !Array.isArray(body.items) ||
          !body.items.every(isViewDto)
        )
          return unexpected
        return { ok: true, value: { items: body.items.map(toPublished), total: body.total } }
      }),
  }
}
