// Endereços da valorização (contracts/ui-costs.md › Estoque valorizado).
import type { ValuationItemKind } from '../domain/valuation'

/** Estoque valorizado da loja: `/custos/estoque`. */
export const VALUATION_PATH = '/custos/estoque'

/** `?custo=com|sem`: `true` = com custo, `false` = sem custo, `null` = todos. */
export function parseCostFilter(raw: string | null): {
  hasCost: boolean | null
  normalized: boolean
} {
  if (raw === null) return { hasCost: null, normalized: false }
  if (raw === 'com') return { hasCost: true, normalized: false }
  if (raw === 'sem') return { hasCost: false, normalized: false }
  return { hasCost: null, normalized: true }
}

export function costFilterParam(hasCost: boolean | null): string {
  if (hasCost === null) return ''
  return hasCost ? 'com' : 'sem'
}

/** `?tipo=variantes|materiais`: `null` = todos. */
export function parseKindFilter(raw: string | null): {
  itemKind: ValuationItemKind | null
  normalized: boolean
} {
  if (raw === null) return { itemKind: null, normalized: false }
  if (raw === 'variantes') return { itemKind: 'variant', normalized: false }
  if (raw === 'materiais') return { itemKind: 'material', normalized: false }
  return { itemKind: null, normalized: true }
}

export function kindFilterParam(itemKind: ValuationItemKind | null): string {
  if (itemKind === null) return ''
  return itemKind === 'variant' ? 'variantes' : 'materiais'
}

/** Lista da loja na página e nos filtros pedidos; a primeira página e "todos" ficam implícitos. */
export function valuationHref({
  page,
  itemKind = null,
  hasCost,
}: {
  page: number
  itemKind?: ValuationItemKind | null
  hasCost: boolean | null
}): string {
  const params = new URLSearchParams()
  const kind = kindFilterParam(itemKind)
  if (kind !== '') params.set('tipo', kind)
  const cost = costFilterParam(hasCost)
  if (cost !== '') params.set('custo', cost)
  if (page > 1) params.set('pagina', String(page))
  const query = params.toString()
  return query === '' ? VALUATION_PATH : `${VALUATION_PATH}?${query}`
}
