// Erro dos gateways de engenharia: o `kind` do catálogo mais o código refinado de `409`/`422`.
import type { CatalogErrorKind } from '../../catalog/domain/category'

/** Códigos refinados documentados em `docs/openapi-admin-engineering.yaml`. */
export type EngineeringConflictCode =
  | 'duplicate_material'
  | 'duplicate_sequence'
  | 'quantity_precision'
  | 'too_many_entries'
  | 'draft_already_exists'
  | 'invalid_transition'
  | 'stale_revision'
  | 'inactive_reference'
  | 'archived_variant'
  | 'unit_not_allowed'
  | 'machine_work_center_mismatch'
  | 'incomplete_specification'
  | 'idempotency_key_reused'

export interface EngineeringError {
  readonly kind: CatalogErrorKind
  /** Só com `kind = 'conflict'` ou `'validation'` e um código documentado da operação. */
  readonly reason?: EngineeringConflictCode
}

/** Escrita sem resposta definitiva: pode ou não ter sido aplicada no servidor. */
export function isUncertain(error: { readonly kind: CatalogErrorKind }): boolean {
  return error.kind === 'network' || error.kind === 'unexpected' || error.kind === 'unavailable'
}
