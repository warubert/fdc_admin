// Ficha técnica e roteiro de uma variante, com versões. Sem dependência de React, Next, Redux ou
// HTTP. Decimais são sempre texto (Princípio V).
import type { VariantStatus } from '../../catalog/domain/variant'
import type { UnitCode } from '../../materials/domain/unit'

export type { UnitCode }

export type VersionStatus = 'draft' | 'approved' | 'obsolete'
export type VersionOrigin = 'empty' | 'revision' | 'copy'
export type ItemKind = 'direct_material' | 'packaging'

export const VERSION_STATUSES: readonly VersionStatus[] = ['draft', 'approved', 'obsolete']
export const VERSION_ORIGINS: readonly VersionOrigin[] = ['empty', 'revision', 'copy']
export const ITEM_KINDS: readonly ItemKind[] = ['direct_material', 'packaging']

/** Autores (`created_by` etc.) são validados no DTO e não guardados: não são exibidos. */
export interface SpecificationVersionSummary {
  readonly id: string
  readonly variantId: string
  readonly versionNumber: number
  readonly status: VersionStatus
  readonly revision: number
  readonly origin: VersionOrigin
  readonly sourceVersionId: string | null
  readonly notes: string | null
  readonly createdAt: string
  readonly approvedAt: string | null
  readonly obsoletedAt: string | null
}

export interface SpecificationItem {
  readonly position: number
  readonly materialId: string
  readonly kind: ItemKind
  readonly quantity: string
  readonly unit: UnitCode
  readonly baseUnit: UnitCode
  /** Sempre a do servidor; nunca enviada. */
  readonly baseQuantity: string
  readonly plannedLossPercent: string
  /** Necessidade bruta do servidor; nunca enviada. */
  readonly grossBaseQuantity: string
}

export interface SpecificationOperation {
  readonly sequence: number
  readonly name: string
  readonly workCenterId: string
  readonly machineId: string | null
  readonly setupMinutes: string
  readonly runMinutesPerUnit: string
}

export interface SpecificationVersion extends SpecificationVersionSummary {
  readonly items: readonly SpecificationItem[]
  readonly operations: readonly SpecificationOperation[]
}

export interface ItemInput {
  readonly materialId: string
  readonly kind: ItemKind
  readonly quantity: string
  readonly unit: UnitCode
  readonly plannedLossPercent: string
}

export interface OperationInput {
  readonly sequence: number
  readonly name: string
  readonly workCenterId: string
  readonly machineId: string | null
  readonly setupMinutes: string
  readonly runMinutesPerUnit: string
}

export interface ContentRequest {
  readonly revision: number
  readonly notes: string | null
  readonly items: readonly ItemInput[]
  readonly operations: readonly OperationInput[]
}

export interface CreateVersionRequest {
  readonly sourceVersionId: string | null
  readonly notes: string | null
}

/** Somente o rascunho aceita edição, exclusão e aprovação (FR-014). */
export const isEditable = (version: { readonly status: VersionStatus }): boolean =>
  version.status === 'draft'

export type CreateVersionAvailability = 'ok' | 'archived' | 'draft_open'

/**
 * Orientação para as ações de criação (FR-006): o rascunho aberto é detectado pela página de
 * versões carregada; o servidor decide em definitivo.
 */
export function canCreateVersion(
  variantStatus: VariantStatus,
  versions: readonly { readonly status: VersionStatus }[],
): CreateVersionAvailability {
  if (variantStatus === 'archived') return 'archived'
  return versions.some((version) => version.status === 'draft') ? 'draft_open' : 'ok'
}

/** A vigente no topo; o restante na ordem recebida. */
export function currentFirst<T extends { readonly id: string }>(
  versions: readonly T[],
  currentId: string | null,
): T[] {
  const current = versions.filter((version) => version.id === currentId)
  return [...current, ...versions.filter((version) => version.id !== currentId)]
}
