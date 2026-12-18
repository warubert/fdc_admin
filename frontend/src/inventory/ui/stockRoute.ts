/** Endereço da página de estoque da variante. */
export const variantStockHref = (productId: string, variantId: string) =>
  `/produtos/${productId}/variantes/${variantId}/estoque`
