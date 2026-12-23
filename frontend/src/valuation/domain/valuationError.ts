// Erro dos gateways de valorização: o `kind` do catálogo mais o código recebido em `409`.
import type { CatalogErrorKind } from '../../catalog/domain/category'

export interface ValuationError {
  readonly kind: CatalogErrorKind
  /**
   * Código recebido em `409` (o contrato não os enumera; research R6). Serve só para escolher
   * uma mensagem própria; a mensagem da API é descartada.
   */
  readonly code?: string
}

/** Escrita sem resposta definitiva: pode ou não ter sido aplicada no servidor. */
export function isUncertain(error: { readonly kind: CatalogErrorKind }): boolean {
  return error.kind === 'network' || error.kind === 'unexpected' || error.kind === 'unavailable'
}
