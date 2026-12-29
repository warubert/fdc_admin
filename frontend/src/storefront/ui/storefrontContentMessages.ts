// Mensagens por motivo de coleções, homepage, configurações e domínios (contracts/ui-routes.md).
import { errorText, type ReasonMessages } from '../../shared/ui/errorText'
import type { StorefrontError } from '../domain/publication'

export const COLLECTION_SLUG_TAKEN = 'Já existe uma coleção com este endereço.'
export const COLLECTION_SLUG_LOCKED = 'Retire a coleção da vitrine para mudar o endereço.'

export const COLLECTION_REASONS: ReasonMessages = {
  collection_slug_taken: COLLECTION_SLUG_TAKEN,
  collection_slug_locked: COLLECTION_SLUG_LOCKED,
  collection_in_use: 'A coleção é usada na homepage. Remova a seção antes de excluir.',
  collection_product_duplicate: 'Este produto já está na coleção.',
  invalid_transition: 'A coleção já está em rascunho.',
}

export const HOMEPAGE_REASONS: ReasonMessages = {
  homepage_empty: 'Acrescente ao menos uma seção antes de publicar.',
  invalid_transition: 'A homepage já está fora da vitrine.',
}

export const DOMAIN_REASONS: ReasonMessages = {
  domain_taken: 'Este domínio já está em uso.',
}

export const storefrontText = (error: StorefrontError, reasons: ReasonMessages = {}, waiting = 0) =>
  errorText(error, reasons, waiting)
