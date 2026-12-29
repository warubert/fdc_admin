/** Endereço da área da vitrine (contracts/ui-routes.md). */
export const STOREFRONT_PATH = '/vitrine'

/** A primeira página não leva parâmetro. */
export function storefrontHref(page: number) {
  return page > 1 ? `${STOREFRONT_PATH}?pagina=${page}` : STOREFRONT_PATH
}

export const COLLECTIONS_PATH = '/vitrine/colecoes'
export const NEW_COLLECTION_PATH = '/vitrine/colecoes/nova'
export const HOMEPAGE_PATH = '/vitrine/homepage'
export const SETTINGS_PATH = '/vitrine/configuracoes'

export const collectionPath = (id: string) => `${COLLECTIONS_PATH}/${id}`
