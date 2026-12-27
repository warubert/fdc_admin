// Validação e tradução das respostas de matérias-primas. Qualquer violação do contrato devolve
// `null` (a resposta vira `unexpected`; FR-021).
import { isRecord } from '../../catalog/infrastructure/catalogHttp'
import { isFactorText, type Conversion } from '../domain/conversion'
import type { Material, MaterialDetails, MaterialStatus } from '../domain/material'
import type { MaterialCategory } from '../domain/materialCategory'
import { isDimension, isUnitCode, type Unit } from '../domain/unit'
import { isUnitCost } from '../domain/unitCost'
import { toPhotoField } from '../../media/infrastructure/entityPhotoDto'

const isText = (value: unknown): value is string => typeof value === 'string'
const isInstant = (value: unknown): value is string =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value))
const isStatus = (value: unknown): value is MaterialStatus =>
  value === 'active' || value === 'inactive'

export function toMaterialCategory(value: unknown): MaterialCategory | null {
  if (!isRecord(value) || !isText(value.id) || !isText(value.name)) return null
  return { id: value.id, name: value.name }
}

export function toUnit(value: unknown): Unit | null {
  if (!isRecord(value) || !isUnitCode(value.code) || !isDimension(value.dimension)) return null
  return { code: value.code, dimension: value.dimension }
}

export function toMaterial(value: unknown): Material | null {
  if (
    !isRecord(value) ||
    !isText(value.id) ||
    !isText(value.name) ||
    !isText(value.category_id) ||
    !isText(value.category_name) ||
    !isUnitCode(value.base_unit) ||
    !isStatus(value.status) ||
    !(value.unit_cost === null || isUnitCost(value.unit_cost)) ||
    !(value.unit_cost_updated_at === null || isInstant(value.unit_cost_updated_at))
  ) {
    return null
  }
  const photo = toPhotoField(value.photo)
  if (photo === undefined) return null
  return {
    id: value.id,
    name: value.name,
    categoryId: value.category_id,
    categoryName: value.category_name,
    baseUnit: value.base_unit,
    status: value.status,
    unitCost: value.unit_cost,
    unitCostUpdatedAt: value.unit_cost_updated_at,
    photo,
  }
}

export function toConversion(value: unknown): Conversion | null {
  if (
    !isRecord(value) ||
    !isUnitCode(value.unit_code) ||
    !isUnitCode(value.base_unit) ||
    !isFactorText(value.factor_to_base)
  ) {
    return null
  }
  return {
    unitCode: value.unit_code,
    baseUnit: value.base_unit,
    factorToBase: value.factor_to_base,
  }
}

/** Lista cujos itens passam todos pela tradução; um item inválido invalida a lista. */
export function toList<T>(value: unknown, convert: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(value)) return null
  const items = value.map(convert)
  return items.some((item) => item === null) ? null : (items as T[])
}

/** `expectedId`: em `get`, o material devolvido precisa ser o pedido. */
export function toMaterialDetails(value: unknown, expectedId?: string): MaterialDetails | null {
  if (!isRecord(value)) return null
  const material = toMaterial(value.material)
  const conversions = toList(value.conversions, toConversion)
  if (!material || !conversions) return null
  if (expectedId !== undefined && material.id !== expectedId) return null
  if (conversions.some((item) => item.baseUnit !== material.baseUnit)) return null
  return { material, conversions }
}
