// Categoria do catálogo. Sem dependência de React, Next, Redux ou HTTP.

/** Categoria como devolvida pela API (data-model.md → Category). */
export interface Category {
  readonly id: string
  readonly name: string
  /** Único por loja entre categorias; normalizado pelo servidor; estável ao renomear. */
  readonly slug: string
  /** `null` = nível superior. */
  readonly parentId: string | null
}

/** Rascunho do formulário de criação ou edição (data-model.md → CategoryDraft). */
export interface CategoryDraft {
  readonly name: string
  readonly slug: string
  readonly parentId: string | null
}

/** Dados enviados à API; o gateway traduz para o formato de transporte. */
export interface CategoryInput {
  readonly name: string
  readonly slug: string | null
  readonly parentId: string | null
}

export type CatalogErrorKind =
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'validation'
  | 'unavailable'
  | 'network'
  | 'unexpected'

/**
 * Código refinado do erro (`error.code`, ADR-016). Os de conflito aparecem com
 * `kind = 'conflict'`; `product_needs_price` aparece com `kind = 'validation'` na ativação.
 */
export type CatalogConflictReason =
  'duplicate_sku' | 'duplicate_variant_combination' | 'active_variant_needs_price'

/** Motivos das recusas de foto (`409` e `422` do envio). */
export type PhotoErrorReason = 'photo_limit_reached' | 'unsupported_photo_type' | 'photo_too_large'

export type CatalogErrorReason = CatalogConflictReason | 'product_needs_price' | PhotoErrorReason

export interface CatalogError {
  readonly kind: CatalogErrorKind
  readonly reason?: CatalogErrorReason
}

export interface CategoryDraftErrors {
  readonly name?: 'required'
}

export function validateCategoryDraft(draft: CategoryDraft): CategoryDraftErrors {
  return draft.name.trim() === '' ? { name: 'required' } : {}
}

const blankToNull = (value: string) => (value.trim() === '' ? null : value)

export function toCreateInput(draft: CategoryDraft): CategoryInput {
  return { name: draft.name, slug: blankToNull(draft.slug), parentId: draft.parentId }
}

/**
 * O pai pretendido vai sempre no envio (nunca removido por omissão); slug em branco ou igual ao
 * original vira `null`, e o servidor mantém o atual.
 */
export function toUpdateInput(draft: CategoryDraft, original: Category): CategoryInput {
  const slug = blankToNull(draft.slug)
  return {
    name: draft.name,
    slug: slug === original.slug ? null : slug,
    parentId: draft.parentId,
  }
}

export function draftFromCategory(category: Category): CategoryDraft {
  return { name: category.name, slug: category.slug, parentId: category.parentId }
}

export function isDraftDirty(draft: CategoryDraft, baseline: CategoryDraft): boolean {
  return (
    draft.name !== baseline.name ||
    draft.slug !== baseline.slug ||
    draft.parentId !== baseline.parentId
  )
}

/** Mutação sem resposta definitiva: pode ou não ter sido aplicada no servidor. */
export function isUncertain(error: CatalogError): boolean {
  return error.kind === 'network' || error.kind === 'unexpected'
}
