// Erro dos gateways de produção: o `kind` do catálogo mais o código refinado de `409`.
import type { CatalogErrorKind } from '../../catalog/domain/category'

/** Códigos refinados documentados em `docs/openapi-admin-production.yaml`. */
export type ProductionConflictCode =
  | 'invalid_transition'
  | 'stale_revision'
  | 'archived_variant'
  | 'no_current_specification'
  | 'specification_not_current'
  | 'not_planned'
  | 'inactive_reference'
  | 'no_standard_cost'
  | 'insufficient_availability'
  | 'order_not_in_progress'
  | 'operation_not_started'
  | 'reason_required'
  | 'already_reversed'
  | 'machine_not_in_work_center'
  | 'output_exceeds_planned'
  | 'operations_not_completed'
  | 'insufficient_stock'
  | 'idempotency_key_reused'

export interface ProductionError {
  readonly kind: CatalogErrorKind
  /** Só com `kind = 'conflict'` e um código documentado da operação. */
  readonly code?: ProductionConflictCode
  /** `429`: tratado como indisponível, com a espera pedida (segundos) quando informada. */
  readonly rateLimited?: true
  readonly retryAfter?: number | null
}

/** Escrita sem resposta definitiva: pode ou não ter sido aplicada no servidor. */
export function isUncertain(error: { readonly kind: CatalogErrorKind }): boolean {
  return error.kind === 'network' || error.kind === 'unexpected' || error.kind === 'unavailable'
}
