// Material e rascunho do formulário. Sem dependência de React, Next, Redux ou HTTP.
import type { EntityPhoto } from '../../media/domain/entityPhoto'
import type { Conversion } from './conversion'
import type { UnitCode } from './unit'
import type { UnitCost } from './unitCost'

export type MaterialStatus = 'active' | 'inactive'

export interface Material {
  readonly id: string
  readonly name: string
  readonly categoryId: string
  readonly categoryName: string
  readonly baseUnit: UnitCode
  readonly status: MaterialStatus
  /** BRL por unidade-base, texto exato; `null` = sem custo (nunca zero). */
  readonly unitCost: UnitCost | null
  /** Instante UTC da última mudança do custo; `null` quando não há custo. */
  readonly unitCostUpdatedAt: string | null
  /** Foto opcional do material (R8); `null` sem foto. */
  readonly photo: EntityPhoto | null
}

export interface MaterialDetails {
  readonly material: Material
  readonly conversions: readonly Conversion[]
}

export interface MaterialDraft {
  readonly name: string
  readonly categoryId: string | null
  readonly baseUnit: UnitCode | null
}

export interface MaterialCreateInput {
  readonly name: string
  readonly categoryId: string
  readonly baseUnit: UnitCode
}

/** A unidade-base nunca é enviada na edição (imutável). */
export interface MaterialUpdateInput {
  readonly name: string
  readonly categoryId: string
}

export const MATERIAL_NAME_MAX = 200

export interface MaterialDraftErrors {
  readonly name?: 'required' | 'too_long'
  readonly categoryId?: 'required'
  readonly baseUnit?: 'required'
}

export function validateMaterialDraft(
  draft: MaterialDraft,
  mode: 'create' | 'edit',
): MaterialDraftErrors {
  const name = draft.name.trim()
  const errors: { -readonly [K in keyof MaterialDraftErrors]: MaterialDraftErrors[K] } = {}
  if (name === '') errors.name = 'required'
  else if (name.length > MATERIAL_NAME_MAX) errors.name = 'too_long'
  if (!draft.categoryId) errors.categoryId = 'required'
  if (mode === 'create' && !draft.baseUnit) errors.baseUnit = 'required'
  return errors
}

/** `null` quando o rascunho está incompleto (a validação vem antes). */
export function toMaterialCreateInput(draft: MaterialDraft): MaterialCreateInput | null {
  if (!draft.categoryId || !draft.baseUnit) return null
  return { name: draft.name.trim(), categoryId: draft.categoryId, baseUnit: draft.baseUnit }
}

export function toMaterialUpdateInput(draft: MaterialDraft): MaterialUpdateInput | null {
  if (!draft.categoryId) return null
  return { name: draft.name.trim(), categoryId: draft.categoryId }
}

export function draftFromMaterial(material: Material): MaterialDraft {
  return { name: material.name, categoryId: material.categoryId, baseUnit: material.baseUnit }
}

export function isMaterialDraftDirty(draft: MaterialDraft, baseline: MaterialDraft): boolean {
  return (
    draft.name !== baseline.name ||
    draft.categoryId !== baseline.categoryId ||
    draft.baseUnit !== baseline.baseUnit
  )
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Id do endereço com formato de UUID; outro valor não é consultado. */
export function isMaterialId(value: string): boolean {
  return UUID.test(value)
}

export function nextStatus(status: MaterialStatus): MaterialStatus {
  return status === 'active' ? 'inactive' : 'active'
}

export function materialStatusLabel(status: MaterialStatus): string {
  return status === 'active' ? 'Ativo' : 'Inativo'
}
