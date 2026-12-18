// Unidades de medida de materiais. Sem dependência de React, Next, Redux ou HTTP.

export const UNIT_CODES = ['unit', 'g', 'kg', 'cm', 'm', 'ml', 'l'] as const
export type UnitCode = (typeof UNIT_CODES)[number]

export const DIMENSIONS = ['count', 'mass', 'length', 'volume'] as const
export type Dimension = (typeof DIMENSIONS)[number]

/** Unidade do catálogo do servidor; a dimensão é autoridade da API. */
export interface Unit {
  readonly code: UnitCode
  readonly dimension: Dimension
}

export function isUnitCode(value: unknown): value is UnitCode {
  return typeof value === 'string' && (UNIT_CODES as readonly string[]).includes(value)
}

export function isDimension(value: unknown): value is Dimension {
  return typeof value === 'string' && (DIMENSIONS as readonly string[]).includes(value)
}

export const UNIT_LABELS: Record<UnitCode, string> = {
  unit: 'Unidade (un)',
  g: 'Grama (g)',
  kg: 'Quilograma (kg)',
  cm: 'Centímetro (cm)',
  m: 'Metro (m)',
  ml: 'Mililitro (ml)',
  l: 'Litro (l)',
}

export const UNIT_SYMBOLS: Record<UnitCode, string> = {
  unit: 'un',
  g: 'g',
  kg: 'kg',
  cm: 'cm',
  m: 'm',
  ml: 'ml',
  l: 'l',
}

export const DIMENSION_LABELS: Record<Dimension, string> = {
  count: 'Contagem',
  mass: 'Massa',
  length: 'Comprimento',
  volume: 'Volume',
}

export interface UnitGroup {
  readonly dimension: Dimension
  readonly units: readonly Unit[]
}

/** Grupos na ordem das dimensões; dimensões sem unidade ficam de fora. */
export function unitsByDimension(units: readonly Unit[]): UnitGroup[] {
  return DIMENSIONS.map((dimension) => ({
    dimension,
    units: units.filter((unit) => unit.dimension === dimension),
  })).filter((group) => group.units.length > 0)
}
