// Endereços da área de produtos (contracts/ui-routes.md).
export { PRODUCTS_PATH, productsHref } from '../domain/productPagination'

/** Página própria do produto. */
export function productHref(productId: string) {
  return `/produtos/${encodeURIComponent(productId)}`
}
