// Erro dos gateways de recursos: o `kind` do catálogo mais o código refinado de `409`.
import type { CatalogErrorKind } from '../../catalog/domain/category'

export type ResourceConflictReason =
  | 'duplicate_code'
  | 'duplicate_name'
  | 'duplicate_registration_code'
  | 'inactive_reference'
  | 'rate_not_after_latest'
  | 'rate_before_today'
  | 'inactive_resource'
  | 'idempotency_key_reused'
  | 'rate_already_effective'

export interface ResourceError {
  readonly kind: CatalogErrorKind
  /** Só aparece com `kind = 'conflict'` e um código documentado da operação. */
  readonly reason?: ResourceConflictReason
}

/** Escrita sem resposta definitiva: pode ou não ter sido aplicada no servidor. */
export function isUncertain(error: ResourceError): boolean {
  return error.kind === 'network' || error.kind === 'unexpected'
}
