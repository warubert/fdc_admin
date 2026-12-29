// Publicação do conteúdo (ADR-028). Sem dependência de React, Next, Redux ou HTTP.
import { storeLocalToUnixSeconds } from '../../shared/domain/storeTime'

export type PublicationStatus = 'draft' | 'published' | 'scheduled'

export interface ContentImage {
  readonly id: string
  readonly contentType: 'image/jpeg' | 'image/png' | 'image/webp'
  readonly sizeBytes: number
  /** Unix, em segundos. */
  readonly uploadedAt: number
}

export interface Seo {
  readonly title: string | null
  readonly description: string | null
}

export interface Schedule {
  readonly startsAt: number
  readonly endsAt: number | null
}

/** Valores de `datetime-local` no fuso da loja. */
export interface ScheduleDraft {
  readonly start: string
  readonly end: string
}

export interface PublicationTrail {
  readonly publishedAt: number | null
  readonly publishedByUserId: string | null
  readonly unpublishedAt: number | null
  readonly unpublishedByUserId: string | null
}

export interface ScheduleErrors {
  start?: 'required' | 'invalid'
  end?: 'invalid' | 'before_start' | 'past'
}

export function validateSchedule(
  draft: ScheduleDraft,
  timeZone: string,
  nowSeconds: number,
): { value: Schedule } | { errors: ScheduleErrors } {
  const startsAt = storeLocalToUnixSeconds(draft.start, timeZone)
  if (startsAt === null) return { errors: { start: draft.start ? 'invalid' : 'required' } }
  if (!draft.end) return { value: { startsAt, endsAt: null } }
  const endsAt = storeLocalToUnixSeconds(draft.end, timeZone)
  if (endsAt === null) return { errors: { end: 'invalid' } }
  if (endsAt <= startsAt) return { errors: { end: 'before_start' } }
  if (endsAt <= nowSeconds) return { errors: { end: 'past' } }
  return { value: { startsAt, endsAt } }
}

// Só orientam a interface; o servidor decide (`409`).

export function canOfferPublish(
  status: PublicationStatus,
  { hasImage, unpublished }: { hasImage: boolean; unpublished: boolean },
): boolean {
  return hasImage && (status !== 'published' || unpublished)
}

export const canOfferSchedule = (hasImage: boolean): boolean => hasImage

export const canOfferUnpublish = (status: PublicationStatus): boolean => status !== 'draft'

export const canOfferDelete = (status: PublicationStatus): boolean => status === 'draft'
