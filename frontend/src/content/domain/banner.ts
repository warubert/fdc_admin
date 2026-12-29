// Banners da homepage (data-model.md). Sem dependência de React, Next, Redux ou HTTP.
import { sameContent } from './contentDiff'
import type { ContentImage, PublicationStatus, PublicationTrail } from './publication'

export type BannerPlacement = 'home_hero' | 'home_secondary'

export interface BannerContent {
  readonly title: string
  readonly subtitle: string | null
  readonly targetUrl: string | null
  readonly image: ContentImage | null
}

export interface Banner {
  readonly id: string
  readonly placement: BannerPlacement
  readonly sortOrder: number
  readonly hasImage: boolean
  readonly draft: BannerContent
  readonly published: BannerContent | null
  readonly status: PublicationStatus
  readonly scheduledStartAt: number | null
  readonly scheduledEndAt: number | null
  readonly isLive: boolean
  readonly trail: PublicationTrail
  readonly createdAt: number
  readonly updatedAt: number
}

export interface BannerInput {
  readonly placement: BannerPlacement
  readonly sortOrder: number
  readonly title: string
  readonly subtitle: string | null
  readonly targetUrl: string | null
}

export interface BannerDraft {
  placement: BannerPlacement
  sortOrder: string
  title: string
  subtitle: string
  targetUrl: string
}

export type BannerErrors = Partial<Record<keyof BannerDraft, string>>

export const PLACEMENT_LABELS: Record<BannerPlacement, string> = {
  home_hero: 'Principal da home',
  home_secondary: 'Secundário da home',
}

export const emptyBannerDraft = (): BannerDraft => ({
  placement: 'home_hero',
  sortOrder: '0',
  title: '',
  subtitle: '',
  targetUrl: '',
})

export const bannerDraftFrom = (banner: Banner): BannerDraft => ({
  placement: banner.placement,
  sortOrder: String(banner.sortOrder),
  title: banner.draft.title,
  subtitle: banner.draft.subtitle ?? '',
  targetUrl: banner.draft.targetUrl ?? '',
})

export function validateBannerDraft(draft: BannerDraft): BannerErrors {
  const errors: BannerErrors = {}
  const order = draft.sortOrder.trim()
  if (!/^[0-9]+$/.test(order) || Number(order) > 1000) {
    errors.sortOrder = 'A ordem deve ser um inteiro de 0 a 1000.'
  }
  const title = draft.title.trim()
  if (!title) errors.title = 'Informe o título.'
  else if (title.length > 120) errors.title = 'Use no máximo 120 caracteres.'
  if (draft.subtitle.trim().length > 500) errors.subtitle = 'Use no máximo 500 caracteres.'
  const url = draft.targetUrl.trim()
  if (url && (url.length > 2048 || !(url.startsWith('https://') || /^\/(?!\/)/.test(url)))) {
    errors.targetUrl = 'Use um endereço https:// ou um caminho começando com uma única /.'
  }
  return errors
}

export const toBannerInput = (draft: BannerDraft): BannerInput => ({
  placement: draft.placement,
  sortOrder: Number(draft.sortOrder.trim()),
  title: draft.title.trim(),
  subtitle: draft.subtitle.trim() || null,
  targetUrl: draft.targetUrl.trim() || null,
})

export const hasUnpublishedBannerChanges = (banner: Banner): boolean =>
  !sameContent(banner.draft, banner.published)
