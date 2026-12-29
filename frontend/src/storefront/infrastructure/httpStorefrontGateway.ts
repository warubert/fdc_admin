import { createAuthorizedClient } from '../../api/client'
import type { components, paths as StorefrontPaths } from '../../api/generated/storefront'
import {
  COMMON_ERRORS,
  errorCode,
  isRecord,
  type StatusMap,
} from '../../catalog/infrastructure/catalogHttp'
import {
  empty,
  guard,
  isInt,
  isNullableInt,
  isNullableText,
  isText,
  parsed,
  parseItems,
  parseTrail,
} from '../../content/infrastructure/contentHttp'
import type {
  Collection,
  CollectionInput,
  CollectionStatus,
  CollectionSummary,
} from '../domain/collection'
import type { Domain } from '../domain/domain'
import type { BannerPlacement, Homepage, Section, SectionInput } from '../domain/homepage'
import type { StorefrontSettings } from '../domain/settings'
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

const SETTINGS = '/api/v1/admin/storefront/settings'

const isTimeZone = (value: unknown): value is string => {
  if (!isText(value) || value === '') return false
  try {
    new Intl.DateTimeFormat('pt-BR', { timeZone: value })
    return true
  } catch {
    return false
  }
}

function parseSettings(data: unknown): StorefrontSettings | null {
  if (!isRecord(data)) return null
  const { public_slug: publicSlug, is_open: isOpen, currency, timezone } = data
  const updatedAt = data.updated_at
  if (!isText(publicSlug) || typeof isOpen !== 'boolean' || currency !== 'BRL') return null
  if (!isTimeZone(timezone) || !isNullableInt(updatedAt)) return null
  return { publicSlug, isOpen, currency, timezone, updatedAt }
}

const ADMIN = '/api/v1/admin/storefront'
const COLLECTIONS = `${ADMIN}/collections` as const
const COLLECTION = `${ADMIN}/collections/{collection_id}` as const
const PUBLISH_COLLECTION = `${ADMIN}/collections/{collection_id}/publish` as const
const UNPUBLISH_COLLECTION = `${ADMIN}/collections/{collection_id}/unpublish` as const
const COLLECTION_PRODUCTS = `${ADMIN}/collections/{collection_id}/products` as const
const COLLECTION_PRODUCT = `${ADMIN}/collections/{collection_id}/products/{product_id}` as const
const COLLECTION_ORDER = `${ADMIN}/collections/{collection_id}/products/order` as const

const ITEM: StatusMap = { ...COMMON_ERRORS, 404: 'not_found', 422: 'validation' }
const ITEM_CONFLICT: StatusMap = { ...ITEM, 409: 'conflict' }
const PAGED: StatusMap = { ...COMMON_ERRORS, 422: 'validation' }
const CREATE_CONFLICT: StatusMap = { ...PAGED, 409: 'conflict' }

const SLUG_TAKEN = new Set(['collection_slug_taken'] as const)
const SLUG_REASONS = new Set(['collection_slug_taken', 'collection_slug_locked'] as const)
const IN_USE = new Set(['collection_in_use'] as const)
const DUPLICATE = new Set(['collection_product_duplicate'] as const)
const TRANSITION = new Set(['invalid_transition'] as const)

const isTextList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(isText)

function parseCollectionBase(data: unknown) {
  if (!isRecord(data)) return null
  const { id, name, slug, description, status, created_at: createdAt } = data
  const updatedAt = data.updated_at
  const trail = parseTrail(data)
  if (!isText(id) || !isText(name) || !isText(slug) || !isNullableText(description)) return null
  if ((status !== 'draft' && status !== 'published') || !trail) return null
  if (!isInt(createdAt) || !isInt(updatedAt)) return null
  return {
    id,
    name,
    slug,
    description: description ?? null,
    status: status as CollectionStatus,
    trail,
    createdAt,
    updatedAt,
  }
}

function parseCollection(data: unknown): Collection | null {
  const base = parseCollectionBase(data)
  const ids = isRecord(data) ? data.product_ids : null
  return base && isTextList(ids) ? { ...base, productIds: ids } : null
}

function parseSummary(data: unknown): CollectionSummary | null {
  const base = parseCollectionBase(data)
  const count = isRecord(data) ? data.product_count : null
  return base && isInt(count) ? { ...base, productCount: count } : null
}

const collectionBody = (input: CollectionInput) => ({
  name: input.name,
  slug: input.slug,
  description: input.description,
})

const HOMEPAGE = `${ADMIN}/homepage` as const
const SECTIONS = `${ADMIN}/homepage/sections` as const
const SECTION = `${ADMIN}/homepage/sections/{section_id}` as const
const SECTION_ORDER = `${ADMIN}/homepage/sections/order` as const
const PUBLISH_HOMEPAGE = `${ADMIN}/homepage/publish` as const
const UNPUBLISH_HOMEPAGE = `${ADMIN}/homepage/unpublish` as const

const EMPTY_HOMEPAGE = new Set(['homepage_empty'] as const)

function parseSection(data: unknown): Section | null {
  if (!isRecord(data) || !isText(data.id) || !isInt(data.position)) return null
  const base = { id: data.id, position: data.position }
  const { kind, title } = data
  if (kind === 'hero_banners') {
    const placement = data.banner_placement
    if (placement !== 'home_hero' && placement !== 'home_secondary') return null
    return { ...base, kind, bannerPlacement: placement as BannerPlacement }
  }
  if (!isNullableText(title)) return null
  const titled = { ...base, title: title ?? null }
  if (kind === 'featured_collection' && isText(data.collection_id)) {
    return { ...titled, kind, collectionId: data.collection_id }
  }
  if (kind === 'featured_products' && isTextList(data.product_ids)) {
    return { ...titled, kind, productIds: data.product_ids }
  }
  if (kind === 'text' && isText(data.body)) return { ...titled, kind, body: data.body }
  return null
}

function parseSections(data: unknown): Section[] | null {
  if (!Array.isArray(data)) return null
  const sections = data.map(parseSection)
  return sections.every((section) => section !== null) ? (sections as Section[]) : null
}

function parseHomepage(data: unknown): Homepage | null {
  if (!isRecord(data)) return null
  const draftSections = parseSections(data.draft_sections)
  const publishedSections = parseSections(data.published_sections)
  const trail = parseTrail(data)
  const { status } = data
  if (!draftSections || !publishedSections || !trail) return null
  if (status !== 'draft' && status !== 'published') return null
  return { draftSections, publishedSections, status, trail }
}

function sectionBody(input: SectionInput) {
  switch (input.kind) {
    case 'hero_banners':
      return { kind: input.kind, banner_placement: input.bannerPlacement }
    case 'featured_collection':
      return { kind: input.kind, collection_id: input.collectionId, title: input.title }
    case 'featured_products':
      return { kind: input.kind, product_ids: input.productIds, title: input.title }
    case 'text':
      return { kind: input.kind, title: input.title, body: input.body }
  }
}

const DOMAINS = `${ADMIN}/domains` as const
const DOMAIN = `${ADMIN}/domains/{domain_id}` as const

const DOMAIN_TAKEN = new Set(['domain_taken'] as const)

function parseDomain(data: unknown): Domain | null {
  if (!isRecord(data)) return null
  const { id, hostname, status } = data
  const createdAt = data.created_at
  if (!isText(id) || !isText(hostname) || !isInt(createdAt)) return null
  if (status !== 'pending' && status !== 'verified') return null
  return { id, hostname, status, createdAt }
}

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

  const storefront: Partial<StorefrontGateway> = {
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

    getSettings: (signal) =>
      guard(async () =>
        parsed(await client.GET(SETTINGS, { signal }), 200, parseSettings, COMMON_ERRORS),
      ),
  }
  const byCollection = (id: string) => ({ params: { path: { collection_id: id } } })

  const collections: Partial<StorefrontGateway> = {
    listCollections: (query, signal) =>
      guard(async () =>
        parsed(
          await client.GET(COLLECTIONS, { params: { query: { ...query } }, signal }),
          200,
          parseItems(parseSummary),
          PAGED,
        ),
      ),
    getCollection: (id, signal) =>
      guard(async () =>
        parsed(
          await client.GET(COLLECTION, { ...byCollection(id), signal }),
          200,
          parseCollection,
          ITEM,
        ),
      ),
    createCollection: (input) =>
      guard(async () =>
        parsed(
          await client.POST(COLLECTIONS, { body: collectionBody(input) }),
          201,
          parseCollection,
          CREATE_CONFLICT,
          SLUG_TAKEN,
        ),
      ),
    saveCollection: (id, input) =>
      guard(async () =>
        parsed(
          await client.PUT(COLLECTION, { ...byCollection(id), body: collectionBody(input) }),
          200,
          parseCollection,
          ITEM_CONFLICT,
          SLUG_REASONS,
        ),
      ),
    deleteCollection: (id) =>
      guard(async () =>
        empty(await client.DELETE(COLLECTION, byCollection(id)), ITEM_CONFLICT, IN_USE),
      ),
    publishCollection: (id) =>
      guard(async () =>
        parsed(await client.POST(PUBLISH_COLLECTION, byCollection(id)), 200, parseCollection, ITEM),
      ),
    unpublishCollection: (id) =>
      guard(async () =>
        parsed(
          await client.POST(UNPUBLISH_COLLECTION, byCollection(id)),
          200,
          parseCollection,
          ITEM_CONFLICT,
          TRANSITION,
        ),
      ),
    addCollectionProduct: (id, productId) =>
      guard(async () =>
        parsed(
          await client.POST(COLLECTION_PRODUCTS, {
            ...byCollection(id),
            body: { product_id: productId },
          }),
          200,
          parseCollection,
          ITEM_CONFLICT,
          DUPLICATE,
        ),
      ),
    removeCollectionProduct: (id, productId) =>
      guard(async () =>
        parsed(
          await client.DELETE(COLLECTION_PRODUCT, {
            params: { path: { collection_id: id, product_id: productId } },
          }),
          200,
          parseCollection,
          ITEM,
        ),
      ),
    reorderCollectionProducts: (id, productIds) =>
      guard(async () =>
        parsed(
          await client.PUT(COLLECTION_ORDER, {
            ...byCollection(id),
            body: { product_ids: productIds },
          }),
          200,
          parseCollection,
          ITEM,
        ),
      ),
  }

  const bySection = (id: string) => ({ params: { path: { section_id: id } } })

  const homepage: Partial<StorefrontGateway> = {
    getHomepage: (signal) =>
      guard(async () =>
        parsed(await client.GET(HOMEPAGE, { signal }), 200, parseHomepage, COMMON_ERRORS),
      ),
    createSection: (input) =>
      guard(async () =>
        parsed(await client.POST(SECTIONS, { body: sectionBody(input) }), 201, parseSection, ITEM),
      ),
    saveSection: (id, input) =>
      guard(async () =>
        parsed(
          await client.PUT(SECTION, { ...bySection(id), body: sectionBody(input) }),
          200,
          parseSection,
          ITEM,
        ),
      ),
    deleteSection: (id) =>
      guard(async () => empty(await client.DELETE(SECTION, bySection(id)), ITEM)),
    reorderSections: (sectionIds) =>
      guard(async () =>
        parsed(
          await client.PUT(SECTION_ORDER, { body: { section_ids: sectionIds } }),
          200,
          parseHomepage,
          PAGED,
        ),
      ),
    publishHomepage: () =>
      guard(async () =>
        parsed(
          await client.POST(PUBLISH_HOMEPAGE),
          200,
          parseHomepage,
          CREATE_CONFLICT,
          EMPTY_HOMEPAGE,
        ),
      ),
    unpublishHomepage: () =>
      guard(async () =>
        parsed(
          await client.POST(UNPUBLISH_HOMEPAGE),
          200,
          parseHomepage,
          CREATE_CONFLICT,
          TRANSITION,
        ),
      ),
  }

  const configuration: Partial<StorefrontGateway> = {
    saveSettings: ({ isOpen, timezone }) =>
      guard(async () =>
        parsed(
          await client.PUT(SETTINGS, {
            body: { is_open: isOpen, timezone, currency: 'BRL' },
          }),
          200,
          parseSettings,
          PAGED,
        ),
      ),
    listDomains: (signal) =>
      guard(async () =>
        parsed(await client.GET(DOMAINS, { signal }), 200, parseItems(parseDomain), COMMON_ERRORS),
      ),
    registerDomain: (hostname) =>
      guard(async () =>
        parsed(
          await client.POST(DOMAINS, { body: { hostname } }),
          201,
          parseDomain,
          CREATE_CONFLICT,
          DOMAIN_TAKEN,
        ),
      ),
    removeDomain: (id) =>
      guard(async () =>
        empty(await client.DELETE(DOMAIN, { params: { path: { domain_id: id } } }), ITEM),
      ),
  }

  return { ...storefront, ...collections, ...homepage, ...configuration } as StorefrontGateway
}
