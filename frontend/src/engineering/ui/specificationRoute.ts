// Endereços da ficha técnica (contracts/ui-engineering.md › Rotas).
const base = (productId: string, variantId: string) =>
  `/produtos/${encodeURIComponent(productId)}/variantes/${encodeURIComponent(variantId)}/ficha-tecnica`

/** Ficha da variante; a página da lista vai em `?pagina=N` (a partir da 2). */
export function specificationHref(productId: string, variantId: string, page = 1): string {
  const path = base(productId, variantId)
  return page > 1 ? `${path}?pagina=${page}` : path
}

/** Página própria de uma versão. */
export const versionHref = (productId: string, variantId: string, versionId: string) =>
  `${base(productId, variantId)}/${encodeURIComponent(versionId)}`
