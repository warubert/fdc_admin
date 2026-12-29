// Apenas para testes: gateway da vitrine configurável por resposta, com registro de chamadas.
import { createFake, type FakeControls } from '../../../test/fakeGateway'
import type { Collection, CollectionSummary } from '../../domain/collection'
import type { Domain } from '../../domain/domain'
import type { Homepage, Section } from '../../domain/homepage'
import type {
  ProductPublication,
  PublishedProduct,
  StorefrontError,
} from '../../domain/publication'
import type { StorefrontSettings } from '../../domain/settings'
import type { PublishedPage, PublishedQuery, Result, StorefrontGateway } from '../ports'

type Responder<A extends unknown[], T> =
  | Result<T, StorefrontError>
  | Promise<Result<T, StorefrontError>>
  | ((...args: A) => Result<T, StorefrontError> | Promise<Result<T, StorefrontError>>)

export interface FakeStorefrontResponses {
  getPublication: Responder<[string], ProductPublication>
  publish: Responder<[string], ProductPublication>
  unpublish: Responder<[string], ProductPublication>
  listPublished: Responder<[PublishedQuery], PublishedPage>
}

type PublicationMethod = keyof FakeStorefrontResponses
export type ExtendedGateway = Omit<StorefrontGateway, PublicationMethod>

export interface FakeStorefrontGateway extends StorefrontGateway {
  calls: FakeControls<ExtendedGateway>['calls'] & {
    getPublication: { productId: string; signal: AbortSignal | undefined }[]
    publish: string[]
    unpublish: string[]
    listPublished: (PublishedQuery & { signal: AbortSignal | undefined })[]
  }
  respond<K extends keyof FakeStorefrontResponses>(
    method: K,
    responder: FakeStorefrontResponses[K],
  ): void
  respond(method: keyof ExtendedGateway, responder: unknown): void
}

export const PRODUCT_ID = '11111111-1111-4111-8111-111111111111'
/** 28/12/2026 23:37 em America/Sao_Paulo. */
export const PUBLISHED_AT = 1_798_511_878

export const storefrontOk = <T>(value: T): Result<T, StorefrontError> => ({ ok: true, value })
export const storefrontFail = (
  kind: StorefrontError['kind'],
  reason?: StorefrontError['reason'],
): Result<never, StorefrontError> => ({
  ok: false,
  error: reason ? { kind, reason } : { kind },
})

export function publication(overrides: Partial<ProductPublication> = {}): ProductPublication {
  return {
    productId: PRODUCT_ID,
    published: false,
    publishedAt: null,
    catalogStatus: 'active',
    visible: false,
    ...overrides,
  }
}

export const publishedPublication = (overrides: Partial<ProductPublication> = {}) =>
  publication({ published: true, publishedAt: PUBLISHED_AT, visible: true, ...overrides })

export function publishedProduct(overrides: Partial<PublishedProduct> = {}): PublishedProduct {
  return {
    productId: PRODUCT_ID,
    name: 'Camiseta básica',
    slug: 'camiseta-basica',
    catalogStatus: 'active',
    publishedAt: PUBLISHED_AT,
    visible: true,
    ...overrides,
  }
}

function run<A extends unknown[], T>(responder: Responder<A, T>, args: A) {
  return Promise.resolve(typeof responder === 'function' ? responder(...args) : responder)
}

export function createFakeStorefrontGateway(
  responses: Partial<FakeStorefrontResponses> = {},
): FakeStorefrontGateway {
  const current: FakeStorefrontResponses = {
    getPublication: storefrontOk(publication()),
    publish: storefrontOk(publishedPublication()),
    unpublish: storefrontOk(publication()),
    listPublished: storefrontOk({ items: [], total: 0 }),
    ...responses,
  }
  const extended = createExtendedFake()
  const calls: FakeStorefrontGateway['calls'] = {
    ...extended.calls,
    getPublication: [],
    publish: [],
    unpublish: [],
    listPublished: [],
  }

  return {
    ...extended,
    calls,
    respond(method: string, responder: unknown) {
      if (method in current) Object.assign(current, { [method]: responder })
      else extended.respond(method as keyof ExtendedGateway, responder)
    },
    getPublication(productId, signal) {
      calls.getPublication.push({ productId, signal })
      return run(current.getPublication, [productId])
    },
    publish(productId) {
      calls.publish.push(productId)
      return run(current.publish, [productId])
    },
    unpublish(productId) {
      calls.unpublish.push(productId)
      return run(current.unpublish, [productId])
    },
    listPublished(query, signal) {
      calls.listPublished.push({ ...query, signal })
      return run(current.listPublished, [query])
    },
  }
}

export const COLLECTION_ID = '44444444-4444-4444-8444-444444444444'
export const DOMAIN_ID = '55555555-5555-4555-8555-555555555555'

const trail = {
  publishedAt: null,
  publishedByUserId: null,
  unpublishedAt: null,
  unpublishedByUserId: null,
}

export function collection(overrides: Partial<Collection> = {}): Collection {
  return {
    id: COLLECTION_ID,
    name: 'Verão',
    slug: 'verao',
    description: null,
    productIds: [],
    status: 'draft',
    trail,
    createdAt: PUBLISHED_AT,
    updatedAt: PUBLISHED_AT,
    ...overrides,
  }
}

export function collectionSummary(overrides: Partial<CollectionSummary> = {}): CollectionSummary {
  return {
    id: COLLECTION_ID,
    name: 'Verão',
    slug: 'verao',
    description: null,
    productCount: 0,
    status: 'draft',
    trail,
    createdAt: PUBLISHED_AT,
    updatedAt: PUBLISHED_AT,
    ...overrides,
  }
}

export function section(overrides: Partial<Section> & { kind?: Section['kind'] } = {}): Section {
  return {
    id: 'section-1',
    position: 0,
    kind: 'text',
    title: 'Boas-vindas',
    body: 'Olá',
    ...overrides,
  } as Section
}

export function homepage(overrides: Partial<Homepage> = {}): Homepage {
  return { draftSections: [], publishedSections: [], status: 'draft', trail, ...overrides }
}

export function settings(overrides: Partial<StorefrontSettings> = {}): StorefrontSettings {
  return {
    publicSlug: 'loja-alfa',
    isOpen: false,
    currency: 'BRL',
    timezone: 'America/Sao_Paulo',
    updatedAt: null,
    ...overrides,
  }
}

export function domain(overrides: Partial<Domain> = {}): Domain {
  return {
    id: DOMAIN_ID,
    hostname: 'loja-alfa.exemplo.com.br',
    status: 'pending',
    createdAt: PUBLISHED_AT,
    ...overrides,
  }
}

function createExtendedFake() {
  const ok = storefrontOk(undefined)
  return createFake<ExtendedGateway>({
    listCollections: storefrontOk([]),
    getCollection: storefrontOk(collection()),
    createCollection: storefrontOk(collection()),
    saveCollection: storefrontOk(collection()),
    deleteCollection: ok,
    publishCollection: storefrontOk(collection({ status: 'published' })),
    unpublishCollection: storefrontOk(collection()),
    addCollectionProduct: storefrontOk(collection()),
    removeCollectionProduct: storefrontOk(collection()),
    reorderCollectionProducts: storefrontOk(collection()),
    getHomepage: storefrontOk(homepage()),
    createSection: storefrontOk(section()),
    saveSection: storefrontOk(section()),
    deleteSection: ok,
    reorderSections: storefrontOk(homepage()),
    publishHomepage: storefrontOk(homepage({ status: 'published' })),
    unpublishHomepage: storefrontOk(homepage()),
    getSettings: storefrontOk(settings()),
    saveSettings: storefrontOk(settings()),
    listDomains: storefrontOk([]),
    registerDomain: storefrontOk(domain()),
    removeDomain: ok,
  })
}
