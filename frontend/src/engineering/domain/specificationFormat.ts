// Rótulos e formatação da ficha técnica. Decimais por manipulação de texto, sem arredondar.
import { formatDecimalText } from '../../materials/domain/conversion'
import { UNIT_SYMBOLS } from '../../materials/domain/unit'
import type { ItemKind, UnitCode, VersionOrigin, VersionStatus } from './specification'

export const VERSION_STATUS_LABELS: Record<VersionStatus, string> = {
  draft: 'Rascunho',
  approved: 'Aprovada',
  obsolete: 'Obsoleta',
}

export const VERSION_ORIGIN_LABELS: Record<VersionOrigin, string> = {
  empty: 'Vazia',
  revision: 'Revisão',
  copy: 'Cópia',
}

export const ITEM_KIND_LABELS: Record<ItemKind, string> = {
  direct_material: 'Material direto',
  packaging: 'Embalagem de fabricação',
}

export const formatQuantity = (text: string, unit: UnitCode): string =>
  `${formatDecimalText(text)} ${UNIT_SYMBOLS[unit]}`

export const formatLoss = (text: string): string => `${formatDecimalText(text)} %`

export const formatMinutes = (text: string): string => `${formatDecimalText(text)} min`

/** Os 8 primeiros caracteres do identificador. */
export const shortId = (id: string): string => id.slice(0, 8)

/** Referência já resolvida para exibição: texto ("CÓD — Nome" ou nome) e estado. */
export interface ReferenceDisplay {
  readonly text: string
  readonly active: boolean
}

export function referenceLabel(reference: ReferenceDisplay | undefined, id: string): string {
  if (!reference) return `${shortId(id)} (não carregado)`
  return reference.active ? reference.text : `${reference.text} (inativo)`
}
