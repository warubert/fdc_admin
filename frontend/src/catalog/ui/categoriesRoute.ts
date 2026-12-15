// Endereços da área de categorias (contracts/ui-routes.md).
export const CATEGORIES_PATH = '/categorias'

/** Endereço da página `page`; a primeira não leva parâmetro. */
export function categoriesHref(page: number) {
  return page <= 1 ? CATEGORIES_PATH : `${CATEGORIES_PATH}?pagina=${page}`
}
