// Endereços da valorização (contracts/ui-costs.md › Estoque valorizado).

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

/** Lista da loja na página e no filtro pedidos; a primeira página e "todos" ficam implícitos. */
export function valuationHref({
  page,
  hasCost,
}: {
  page: number
  hasCost: boolean | null
}): string {
  const params = new URLSearchParams()
  const cost = costFilterParam(hasCost)
  if (cost !== '') params.set('custo', cost)
  if (page > 1) params.set('pagina', String(page))
  const query = params.toString()
  return query === '' ? VALUATION_PATH : `${VALUATION_PATH}?${query}`
}
