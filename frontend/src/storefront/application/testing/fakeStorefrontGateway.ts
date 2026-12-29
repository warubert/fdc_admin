// Apenas para testes: gateway da vitrine configurável por resposta, com registro de chamadas.
import type {
  ProductPublication,
  PublishedProduct,
  StorefrontError,
} from '../../domain/publication'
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

export interface FakeStorefrontGateway extends StorefrontGateway {
  calls: {
    getPublication: { productId: string; signal: AbortSignal | undefined }[]
    publish: string[]
    unpublish: string[]
    listPublished: (PublishedQuery & { signal: AbortSignal | undefined })[]
  }
  respond<K extends keyof FakeStorefrontResponses>(
    method: K,
    responder: FakeStorefrontResponses[K],
  ): void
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
  const calls: FakeStorefrontGateway['calls'] = {
    getPublication: [],
    publish: [],
    unpublish: [],
    listPublished: [],
  }

  return {
    calls,
    respond(method, responder) {
      current[method] = responder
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
