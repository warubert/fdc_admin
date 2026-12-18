// Produto do catálogo. Sem dependência de React, Next, Redux ou HTTP.

export type ProductStatus = 'draft' | 'active' | 'archived'

/** Produto como devolvido pela API (data-model.md → Product). */
export interface Product {
  readonly id: string
  readonly name: string
  /** Único por loja entre produtos; gerado se omitido; estável ao renomear (ADR-004). */
  readonly slug: string
  readonly status: ProductStatus
  /** Só variantes ativas (`variant_count` no contrato). */
  readonly activeVariantCount: number
}

/** Rascunho do formulário de criação ou edição (data-model.md → ProductDraft). */
export interface ProductDraft {
  readonly name: string
  readonly slug: string
}

/** Dados enviados à API; `slug: null` → o servidor gera (criação) ou mantém (edição). */
export interface ProductInput {
  readonly name: string
  readonly slug: string | null
}

/** Mudança de estado oferecida; `reactivate` usa a mesma operação de `activate`. */
export type ProductTransition = 'activate' | 'archive' | 'reactivate'

export interface ProductDraftErrors {
  readonly name?: 'required'
}

export function validateProductDraft(draft: ProductDraft): ProductDraftErrors {
  return draft.name.trim() === '' ? { name: 'required' } : {}
}

const blankToNull = (value: string) => (value.trim() === '' ? null : value)

export function toCreateProductInput(draft: ProductDraft): ProductInput {
  return { name: draft.name, slug: blankToNull(draft.slug) }
}

/** Slug em branco ou igual ao original vira `null`: o servidor mantém o atual. */
export function toUpdateProductInput(draft: ProductDraft, original: Product): ProductInput {
  const slug = blankToNull(draft.slug)
  return { name: draft.name, slug: slug === original.slug ? null : slug }
}

export function draftFromProduct(product: Product): ProductDraft {
  return { name: product.name, slug: product.slug }
}

export function isProductDraftDirty(draft: ProductDraft, baseline: ProductDraft): boolean {
  return draft.name !== baseline.name || draft.slug !== baseline.slug
}

const TRANSITIONS: Record<ProductStatus, readonly ProductTransition[]> = {
  draft: ['activate', 'archive'],
  active: ['archive'],
  archived: ['reactivate'],
}

/** Ações de estado oferecidas; só orientam, a decisão é do servidor. */
export function productTransitions(status: ProductStatus): ProductTransition[] {
  return [...TRANSITIONS[status]]
}

/** Orientação de variante ativa obrigatória; não bloqueia a confirmação (FR-018). */
export function needsActiveVariantHint(product: Product, transition: ProductTransition): boolean {
  return transition !== 'archive' && product.activeVariantCount === 0
}

const STATUS_LABELS: Record<ProductStatus, string> = {
  draft: 'Rascunho',
  active: 'Ativo',
  archived: 'Arquivado',
}

export function productStatusLabel(status: ProductStatus): string {
  return STATUS_LABELS[status]
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Id do endereço com formato de UUID; outro valor não é consultado (research R9). */
export function isProductId(value: string): boolean {
  return UUID.test(value)
}
