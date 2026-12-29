// Coleções (ADR-028). Sem dependência de React, Next, Redux ou HTTP.
export type CollectionStatus = 'draft' | 'published'

export interface CollectionTrail {
  readonly publishedAt: number | null
  readonly publishedByUserId: string | null
  readonly unpublishedAt: number | null
  readonly unpublishedByUserId: string | null
}

interface CollectionBase {
  readonly id: string
  readonly name: string
  readonly slug: string
  readonly description: string | null
  readonly status: CollectionStatus
  readonly trail: CollectionTrail
  readonly createdAt: number
  readonly updatedAt: number
}

export interface CollectionSummary extends CollectionBase {
  readonly productCount: number
}

export interface Collection extends CollectionBase {
  readonly productIds: string[]
}

export interface CollectionInput {
  readonly name: string
  readonly slug: string
  readonly description: string | null
}

export interface CollectionDraft {
  name: string
  slug: string
  description: string
}

export type CollectionErrors = Partial<Record<keyof CollectionDraft, string>>

export const MAX_COLLECTION_PRODUCTS = 200

export const emptyCollectionDraft = (): CollectionDraft => ({
  name: '',
  slug: '',
  description: '',
})

export const collectionDraftFrom = (collection: Collection): CollectionDraft => ({
  name: collection.name,
  slug: collection.slug,
  description: collection.description ?? '',
})

export function validateCollectionDraft(draft: CollectionDraft): CollectionErrors {
  const errors: CollectionErrors = {}
  const name = draft.name.trim()
  if (!name) errors.name = 'Informe o nome.'
  else if (name.length > 120) errors.name = 'Use no máximo 120 caracteres.'
  const slug = draft.slug.trim()
  if (!slug) errors.slug = 'Informe o endereço.'
  else if (slug.length > 80) errors.slug = 'Use no máximo 80 caracteres.'
  else if (!/^[a-z0-9-]+$/.test(slug)) errors.slug = 'Use letras minúsculas, números e hífens.'
  if (draft.description.trim().length > 500) errors.description = 'Use no máximo 500 caracteres.'
  return errors
}

export const toCollectionInput = (draft: CollectionDraft): CollectionInput => ({
  name: draft.name.trim(),
  slug: draft.slug.trim(),
  description: draft.description.trim() || null,
})

export const isCollectionSlugLocked = (collection: Pick<CollectionBase, 'status'>): boolean =>
  collection.status === 'published'

export const canAddProduct = (collection: Collection): boolean =>
  collection.productIds.length < MAX_COLLECTION_PRODUCTS
