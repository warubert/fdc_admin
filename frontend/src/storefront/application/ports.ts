import type { RequestScope } from '../../identity/application/ports'
import type { ProductPublication, PublishedProduct, StorefrontError } from '../domain/publication'

export type Result<T, E = StorefrontError> = { ok: true; value: T } | { ok: false; error: E }

export interface PublishedQuery {
  readonly limit: number
  readonly offset: number
}

export interface PublishedPage {
  readonly items: PublishedProduct[]
  readonly total: number
}

/** Porta para a publicação de produtos; nunca lança exceções para respostas HTTP ou rede. */
export interface StorefrontGateway {
  getPublication(productId: string, signal?: AbortSignal): Promise<Result<ProductPublication>>
  /** Nunca repetido. */
  publish(productId: string): Promise<Result<ProductPublication>>
  /** Nunca repetido. */
  unpublish(productId: string): Promise<Result<ProductPublication>>
  /** Publicação mais recente primeiro. */
  listPublished(query: PublishedQuery, signal?: AbortSignal): Promise<Result<PublishedPage>>
}

export interface StorefrontDeps {
  storefrontGateway: StorefrontGateway
  requestScope: RequestScope
}
