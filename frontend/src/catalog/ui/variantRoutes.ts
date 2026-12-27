/** Endereços das páginas da variante. */
/** Ficha de custos. */
export const variantCostHref = (productId: string, variantId: string) =>
  `/produtos/${productId}/variantes/${variantId}/custo`

/** Endereço da galeria de fotos da variante. */
export const variantPhotosHref = (productId: string, variantId: string) =>
  `/produtos/${productId}/variantes/${variantId}/fotos`
