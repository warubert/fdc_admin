/** Endereço da ficha de custos da variante. */
export const variantCostHref = (productId: string, variantId: string) =>
  `/produtos/${productId}/variantes/${variantId}/custo`
