import type { PublicationStatus } from '../domain/publication'

export const STATUS_OPTIONS = [
  { value: '', label: 'Todas' },
  { value: 'draft', label: 'Rascunho' },
  { value: 'published', label: 'Publicada' },
  { value: 'scheduled', label: 'Agendada' },
] as const

export const STATUS_LABELS: Record<PublicationStatus, string> = {
  draft: 'Rascunho',
  published: 'Publicada',
  scheduled: 'Agendada',
}
