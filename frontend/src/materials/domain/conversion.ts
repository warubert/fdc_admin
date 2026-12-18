// Conversão de unidade de um material. O fator é sempre texto decimal exato: só manipulação de
// texto, sem converter para número (Princípio V). Sem dependência de React, Next, Redux ou HTTP.
import { UNIT_CODES, UNIT_SYMBOLS, type Unit, type UnitCode } from './unit'

export interface Conversion {
  readonly unitCode: UnitCode
  readonly baseUnit: UnitCode
  /** Texto decimal exato do servidor (`^[0-9]+(\.[0-9]+)?$`). */
  readonly factorToBase: string
}

const FACTOR_PATTERN = /^[0-9]+(\.[0-9]+)?$/

export function isFactorText(value: unknown): value is string {
  return typeof value === 'string' && FACTOR_PATTERN.test(value)
}

/** Formato brasileiro exato: milhar com ".", fração com ",", sem zeros à direita da fração. */
export function formatDecimalText(text: string): string {
  const [integer, fraction = ''] = text.split('.')
  const groups: string[] = []
  for (let end = integer.length; end > 0; end -= 3) {
    groups.unshift(integer.slice(Math.max(0, end - 3), end))
  }
  const grouped = groups.join('.')
  const trimmed = fraction.replace(/0+$/, '')
  return trimmed === '' ? grouped : `${grouped},${trimmed}`
}

/** "1 cm = 0,01 m". */
export function describeConversion(conversion: Conversion): string {
  const factor = formatDecimalText(conversion.factorToBase)
  return `1 ${UNIT_SYMBOLS[conversion.unitCode]} = ${factor} ${UNIT_SYMBOLS[conversion.baseUnit]}`
}

/** Unidade-base primeiro, depois a ordem do catálogo de unidades. */
export function sortConversions(
  conversions: readonly Conversion[],
  baseUnit: UnitCode,
): Conversion[] {
  const rank = (code: UnitCode) => (code === baseUnit ? -1 : UNIT_CODES.indexOf(code))
  return [...conversions].sort((a, b) => rank(a.unitCode) - rank(b.unitCode))
}

/**
 * Linhas da seção de conversões: a unidade-base sempre primeiro (ADR-007: a base é sempre
 * permitida, com fator 1 para si mesma), seguida das habilitadas na ordem do catálogo. O backend
 * devolve só as conversões habilitadas, sem a base; se um dia a incluir, a do servidor prevalece.
 */
export function conversionRows(
  conversions: readonly Conversion[],
  baseUnit: UnitCode,
): Conversion[] {
  const hasBase = conversions.some((item) => item.unitCode === baseUnit)
  const all = hasBase
    ? conversions
    : [{ unitCode: baseUnit, baseUnit, factorToBase: '1' }, ...conversions]
  return sortConversions(all, baseUnit)
}

/** Unidades da mesma dimensão da base que ainda não estão habilitadas; a base nunca aparece. */
export function compatibleUnits(
  units: readonly Unit[],
  baseUnit: UnitCode,
  conversions: readonly Conversion[],
): Unit[] {
  const base = units.find((unit) => unit.code === baseUnit)
  if (!base) return []
  const enabled = new Set(conversions.map((item) => item.unitCode))
  return units.filter(
    (unit) =>
      unit.dimension === base.dimension && unit.code !== baseUnit && !enabled.has(unit.code),
  )
}

export function isRemovable(conversion: Conversion, baseUnit: UnitCode): boolean {
  return conversion.unitCode !== baseUnit
}
