// Parâmetros dos relatórios no endereço (research R6): `de`, `ate`, `variante`, `produto` e
// `pagina`; vazios são omitidos e a página só aparece a partir da 2.
export interface ReportAddress {
  from?: string | null
  to?: string | null
  variantId?: string | null
  productId?: string | null
  page?: number
}

export function reportSearch({ from, to, variantId, productId, page = 1 }: ReportAddress): string {
  const search = new URLSearchParams()
  const set = (key: string, value: string | null | undefined) => {
    if (value) search.set(key, value)
  }
  set('de', from)
  set('ate', to)
  set('variante', variantId)
  set('produto', productId)
  set('pagina', page > 1 ? String(page) : null)
  const text = search.toString()
  return text === '' ? '' : `?${text}`
}
