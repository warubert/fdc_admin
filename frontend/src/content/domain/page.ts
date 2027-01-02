// Páginas institucionais (data-model.md). Sem dependência de React, Next, Redux ou HTTP.
import { sameContent } from './contentDiff'
import type { PublicationStatus, PublicationTrail, Seo } from './publication'

export interface PageContent {
  readonly title: string
  readonly body: string
  readonly seo: Seo
  /** Menu do topo da loja; fora dele, a página aparece no rodapé (ADR-041). */
  readonly showInMenu: boolean
}

export interface Page {
  readonly id: string
  readonly slug: string
  readonly draft: PageContent
  readonly published: PageContent | null
  readonly status: PublicationStatus
  readonly scheduledStartAt: number | null
  readonly scheduledEndAt: number | null
  readonly isLive: boolean
  readonly trail: PublicationTrail
  readonly createdAt: number
  readonly updatedAt: number
}

export interface PageInput {
  readonly slug: string
  readonly title: string
  readonly body: string
  readonly seo: Seo
  readonly showInMenu: boolean
}

export interface PageDraft {
  slug: string
  title: string
  body: string
  seoTitle: string
  seoDescription: string
  showInMenu: boolean
}

export type PageErrors = Partial<Record<keyof PageDraft, string>>

export const emptyPageDraft = (): PageDraft => ({
  slug: '',
  title: '',
  body: '',
  seoTitle: '',
  seoDescription: '',
  showInMenu: false,
})

export const pageDraftFrom = (page: Page): PageDraft => ({
  slug: page.slug,
  title: page.draft.title,
  body: page.draft.body,
  seoTitle: page.draft.seo.title ?? '',
  seoDescription: page.draft.seo.description ?? '',
  showInMenu: page.draft.showInMenu,
})

export const PAGE_LIMITS = {
  slug: 80,
  title: 120,
  body: 20_000,
  seoTitle: 70,
  seoDescription: 160,
} as const

export function validatePageDraft(draft: PageDraft): PageErrors {
  const errors: PageErrors = {}
  for (const [key, limit] of Object.entries(PAGE_LIMITS) as [keyof typeof PAGE_LIMITS, number][]) {
    if (draft[key].trim().length > limit) errors[key] = `Use no máximo ${limit} caracteres.`
  }
  const slug = draft.slug.trim()
  if (!slug) errors.slug = 'Informe o endereço.'
  else if (!/^[a-z0-9-]+$/.test(slug)) errors.slug = 'Use letras minúsculas, números e hífens.'
  if (!draft.title.trim()) errors.title = 'Informe o título.'
  if (!draft.body.trim()) errors.body = 'Informe o conteúdo.'
  return errors
}

export const toPageInput = (draft: PageDraft): PageInput => ({
  slug: draft.slug.trim(),
  title: draft.title.trim(),
  body: draft.body,
  seo: {
    title: draft.seoTitle.trim() || null,
    description: draft.seoDescription.trim() || null,
  },
  showInMenu: draft.showInMenu,
})

/** O endereço só muda enquanto a página é rascunho (contrato). */
export const isSlugLocked = (page: Page): boolean => page.status !== 'draft'

export const hasUnpublishedPageChanges = (page: Page): boolean =>
  !sameContent(page.draft, page.published)

/** Onde a loja mostra a página: vale a versão publicada; fora do ar, em nenhum lugar. */
export const pagePlacement = (page: Page): 'menu' | 'footer' | null =>
  !page.isLive || !page.published ? null : page.published.showInMenu ? 'menu' : 'footer'
