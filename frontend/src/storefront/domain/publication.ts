// Publicação de produto na vitrine (ADR-030). Sem dependência de React, Next, Redux ou HTTP.
import type { CatalogErrorKind } from '../../catalog/domain/category'

/** Itens por página da lista de publicados. */
export const PUBLISHED_PAGE_SIZE = 25

export type PublicationCatalogStatus = 'draft' | 'active' | 'archived'

/** Estado de um produto na vitrine; `visible` (publicado e ativo) vem do servidor. */
export interface ProductPublication {
  readonly productId: string
  readonly published: boolean
  /** Unix, em segundos. */
  readonly publishedAt: number | null
  readonly catalogStatus: PublicationCatalogStatus
  readonly visible: boolean
}

/** Item da lista de produtos publicados. */
export interface PublishedProduct {
  readonly productId: string
  readonly name: string
  readonly slug: string
  readonly catalogStatus: PublicationCatalogStatus
  /** Unix, em segundos. */
  readonly publishedAt: number
  readonly visible: boolean
}

export interface StorefrontError {
  readonly kind: CatalogErrorKind
  readonly reason?:
    | 'product_not_publishable'
    | 'invalid_transition'
    | 'collection_slug_taken'
    | 'collection_slug_locked'
    | 'collection_in_use'
    | 'collection_product_duplicate'
    | 'homepage_empty'
    | 'domain_taken'
  readonly retryAfterSeconds?: number
  /** Instante (ms) até o qual os envios ficam bloqueados por um `429`. */
  readonly retryUntil?: number
}

export type PublicationView = 'not_published' | 'visible' | 'hidden'

export function publicationView(publication: ProductPublication): PublicationView {
  if (!publication.published) return 'not_published'
  return publication.visible ? 'visible' : 'hidden'
}

/** Só orienta a interface; o servidor é a autoridade. */
export function canOfferPublish(publication: ProductPublication): boolean {
  return !publication.published && publication.catalogStatus === 'active'
}

export function canOfferUnpublish(publication: ProductPublication): boolean {
  return publication.published
}
