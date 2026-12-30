// Composição da homepage (ADR-028). Sem dependência de React, Next, Redux ou HTTP.
import { sameContent } from '../../content/domain/contentDiff'
import type { CollectionStatus, CollectionTrail } from './collection'

/** Posições de banner aceitas em seção: `store_header` não vale aqui (ADR-038). */
export const BANNER_PLACEMENTS = ['home_hero', 'home_secondary'] as const
export type BannerPlacement = (typeof BANNER_PLACEMENTS)[number]

export type SectionInput =
  | { readonly kind: 'hero_banners'; readonly bannerPlacement: BannerPlacement }
  | {
      readonly kind: 'featured_collection'
      readonly collectionId: string
      readonly title: string | null
    }
  | {
      readonly kind: 'featured_products'
      readonly productIds: string[]
      readonly title: string | null
    }
  | { readonly kind: 'text'; readonly title: string | null; readonly body: string }

export type SectionKind = SectionInput['kind']

export type Section = SectionInput & { readonly id: string; readonly position: number }

export interface Homepage {
  readonly draftSections: Section[]
  readonly publishedSections: Section[]
  readonly status: CollectionStatus
  readonly trail: CollectionTrail
}

export const MAX_SECTIONS = 30
export const MAX_FEATURED_PRODUCTS = 24

export interface SectionDraft {
  kind: SectionKind
  bannerPlacement: BannerPlacement
  collectionId: string
  productIds: string[]
  title: string
  body: string
}

export type SectionErrors = Partial<
  Record<'collectionId' | 'productIds' | 'title' | 'body', string>
>

export const emptySectionDraft = (): SectionDraft => ({
  kind: 'hero_banners',
  bannerPlacement: 'home_hero',
  collectionId: '',
  productIds: [],
  title: '',
  body: '',
})

export function sectionDraftFrom(section: Section): SectionDraft {
  const draft = { ...emptySectionDraft(), kind: section.kind }
  if (section.kind === 'hero_banners') draft.bannerPlacement = section.bannerPlacement
  else draft.title = section.title ?? ''
  if (section.kind === 'featured_collection') draft.collectionId = section.collectionId
  if (section.kind === 'featured_products') draft.productIds = [...section.productIds]
  if (section.kind === 'text') draft.body = section.body
  return draft
}

export function validateSectionDraft(draft: SectionDraft): SectionErrors {
  const errors: SectionErrors = {}
  const { kind, productIds } = draft
  if (kind !== 'hero_banners' && draft.title.trim().length > 120) {
    errors.title = 'Use no máximo 120 caracteres.'
  }
  if (kind === 'featured_collection' && !draft.collectionId) {
    errors.collectionId = 'Escolha uma coleção.'
  }
  const distinct = new Set(productIds).size === productIds.length
  if (
    kind === 'featured_products' &&
    (!distinct || productIds.length < 1 || productIds.length > MAX_FEATURED_PRODUCTS)
  ) {
    errors.productIds = 'Escolha de 1 a 24 produtos.'
  }
  if (kind === 'text') {
    if (!draft.body.trim()) errors.body = 'Escreva o texto.'
    else if (draft.body.length > 20_000) errors.body = 'Use no máximo 20000 caracteres.'
  }
  return errors
}

export function toSectionInput(draft: SectionDraft): SectionInput {
  const title = draft.title.trim() || null
  switch (draft.kind) {
    case 'hero_banners':
      return { kind: draft.kind, bannerPlacement: draft.bannerPlacement }
    case 'featured_collection':
      return { kind: draft.kind, collectionId: draft.collectionId, title }
    case 'featured_products':
      return { kind: draft.kind, productIds: draft.productIds, title }
    case 'text':
      return { kind: draft.kind, title, body: draft.body }
  }
}

/** O publicado é uma cópia com outros ids: vale só o tipo, o conteúdo e a sequência. */
export function hasUnpublishedHomepageChanges(homepage: Homepage): boolean {
  if (homepage.status === 'draft') return homepage.draftSections.length > 0
  const content = (sections: readonly Section[]) =>
    sections.map((section) => toSectionInput(sectionDraftFrom(section)))
  return !sameContent(content(homepage.draftSections), content(homepage.publishedSections))
}
