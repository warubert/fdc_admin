// Erro dos gateways de custeio: o `kind` do catálogo mais o código refinado de `409`.
import type { CatalogErrorKind } from '../../catalog/domain/category'

/** Códigos refinados documentados em `docs/openapi-admin-costing.yaml`. */
export type CostingConflictCode =
  | 'incomplete_estimate'
  | 'no_current_specification'
  | 'archived_variant'
  | 'idempotency_key_reused'
  | 'rate_not_after_latest'
  | 'rate_before_today'
  | 'rate_already_effective'

export interface CostingError {
  readonly kind: CatalogErrorKind
  /** Só com `kind = 'conflict'` e um código documentado da operação. */
  readonly code?: CostingConflictCode
}

/** Escrita sem resposta definitiva: pode ou não ter sido aplicada no servidor. */
export function isUncertain(error: { readonly kind: CatalogErrorKind }): boolean {
  return error.kind === 'network' || error.kind === 'unexpected' || error.kind === 'unavailable'
}
