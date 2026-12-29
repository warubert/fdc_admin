// Textos da vitrine por erro (contracts/ui-routes.md).
import type { StorefrontError } from '../domain/publication'

export const PUBLISH_SUCCESS = 'Produto publicado na vitrine.'
export const UNPUBLISH_SUCCESS = 'Produto retirado da vitrine.'

const UNAVAILABLE = 'Serviço indisponível. Tente novamente em instantes.'
const GENERIC = 'Não foi possível concluir. Tente novamente.'

const BY_REASON: Partial<Record<NonNullable<StorefrontError['reason']>, string>> = {
  product_not_publishable: 'Só um produto ativo pode ser publicado. O estado foi atualizado.',
  invalid_transition: 'O produto já não estava publicado. O estado foi atualizado.',
}

const BY_KIND: Partial<Record<StorefrontError['kind'], string>> = {
  not_found: 'Produto não encontrado.',
  forbidden: 'Você não tem permissão para esta ação.',
  unavailable: UNAVAILABLE,
  network: UNAVAILABLE,
}

export function storefrontErrorMessage(error: StorefrontError): string {
  const byReason = error.reason ? BY_REASON[error.reason] : undefined
  if (byReason) return byReason
  return BY_KIND[error.kind] ?? GENERIC
}
