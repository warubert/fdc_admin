import type { RequestScope } from '../../identity/application/ports'
import type {
  Collection,
  CollectionInput,
  CollectionStatus,
  CollectionSummary,
} from '../domain/collection'
import type { Domain } from '../domain/domain'
import type { Homepage, Section, SectionInput } from '../domain/homepage'
import type { ProductPublication, PublishedProduct, StorefrontError } from '../domain/publication'
import type { SettingsInput, StorefrontSettings } from '../domain/settings'

export type Result<T, E = StorefrontError> = { ok: true; value: T } | { ok: false; error: E }

export interface PublishedQuery {
  readonly limit: number
  readonly offset: number
}

export interface PublishedPage {
  readonly items: PublishedProduct[]
  readonly total: number
}

export interface CollectionQuery {
  readonly status?: CollectionStatus
  readonly limit: number
  readonly offset: number
}

/** Porta da vitrine; nunca lança exceções para respostas HTTP ou rede. */
export interface StorefrontGateway {
  getPublication(productId: string, signal?: AbortSignal): Promise<Result<ProductPublication>>
  /** Nunca repetido. */
  publish(productId: string): Promise<Result<ProductPublication>>
  /** Nunca repetido. */
  unpublish(productId: string): Promise<Result<ProductPublication>>
  /** Publicação mais recente primeiro. */
  listPublished(query: PublishedQuery, signal?: AbortSignal): Promise<Result<PublishedPage>>

  listCollections(
    query: CollectionQuery,
    signal?: AbortSignal,
  ): Promise<Result<CollectionSummary[]>>
  getCollection(id: string, signal?: AbortSignal): Promise<Result<Collection>>
  createCollection(input: CollectionInput): Promise<Result<Collection>>
  saveCollection(id: string, input: CollectionInput): Promise<Result<Collection>>
  deleteCollection(id: string): Promise<Result<void>>
  publishCollection(id: string): Promise<Result<Collection>>
  unpublishCollection(id: string): Promise<Result<Collection>>
  addCollectionProduct(id: string, productId: string): Promise<Result<Collection>>
  removeCollectionProduct(id: string, productId: string): Promise<Result<Collection>>
  reorderCollectionProducts(id: string, productIds: string[]): Promise<Result<Collection>>

  getHomepage(signal?: AbortSignal): Promise<Result<Homepage>>
  /** Não idempotente: nunca repetido. */
  createSection(input: SectionInput): Promise<Result<Section>>
  saveSection(id: string, input: SectionInput): Promise<Result<Section>>
  deleteSection(id: string): Promise<Result<void>>
  reorderSections(sectionIds: string[]): Promise<Result<Homepage>>
  publishHomepage(): Promise<Result<Homepage>>
  unpublishHomepage(): Promise<Result<Homepage>>

  getSettings(signal?: AbortSignal): Promise<Result<StorefrontSettings>>
  saveSettings(input: SettingsInput): Promise<Result<StorefrontSettings>>
  listDomains(signal?: AbortSignal): Promise<Result<Domain[]>>
  registerDomain(hostname: string): Promise<Result<Domain>>
  removeDomain(id: string): Promise<Result<void>>
}

export interface StorefrontDeps {
  storefrontGateway: StorefrontGateway
  requestScope: RequestScope
}
