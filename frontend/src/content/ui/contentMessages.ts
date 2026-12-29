// Mensagens por motivo do conteúdo (contracts/ui-routes.md).
import { errorText, type ReasonMessages } from '../../shared/ui/errorText'
import type { ContentError } from '../domain/contentError'

export const IMAGE_TYPE_MESSAGE = 'Use uma imagem JPEG, PNG ou WebP.'
export const IMAGE_SIZE_MESSAGE = 'A imagem deve ter no máximo 5 MB.'
export const BANNER_IMAGE_REQUIRED = 'Envie uma imagem para publicar ou agendar.'
export const SLUG_TAKEN = 'Já existe uma página com este endereço.'
export const SLUG_LOCKED = 'Retire a página da vitrine para mudar o endereço.'

const BASE: ReasonMessages = {
  photo_too_large: IMAGE_SIZE_MESSAGE,
  unsupported_photo_type: IMAGE_TYPE_MESSAGE,
  banner_image_required: BANNER_IMAGE_REQUIRED,
}

export const INFORMATION_REASONS: ReasonMessages = {
  store_information_draft_missing: 'Salve o rascunho antes de publicar.',
}

export const LOGO_REASONS: ReasonMessages = {
  store_information_draft_missing: 'Salve o rascunho antes de enviar o logo.',
}

export const PAGE_REASONS: ReasonMessages = {
  page_slug_taken: SLUG_TAKEN,
  page_slug_locked: SLUG_LOCKED,
  content_published: 'Retire a página da vitrine antes de excluir.',
  invalid_transition: 'A página já está em rascunho.',
}

export const BANNER_REASONS: ReasonMessages = {
  content_published: 'Retire o banner da vitrine antes de excluir.',
  invalid_transition: 'O banner já está em rascunho.',
}

export const contentErrorText = (error: ContentError, reasons: ReasonMessages = {}, waiting = 0) =>
  errorText(error, { ...BASE, ...reasons }, waiting)
