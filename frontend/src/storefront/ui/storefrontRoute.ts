/** Endereço da área da vitrine (contracts/ui-routes.md). */
export const STOREFRONT_PATH = '/vitrine'

/** A primeira página não leva parâmetro. */
export function storefrontHref(page: number) {
  return page > 1 ? `${STOREFRONT_PATH}?pagina=${page}` : STOREFRONT_PATH
}
