export const STORE_INFORMATION_PATH = '/vitrine/informacoes'
export const PAGES_PATH = '/vitrine/paginas'
export const NEW_PAGE_PATH = '/vitrine/paginas/nova'
export const BANNERS_PATH = '/vitrine/banners'
export const NEW_BANNER_PATH = '/vitrine/banners/novo'

export const pagePath = (id: string) => `${PAGES_PATH}/${id}`
export const bannerPath = (id: string) => `${BANNERS_PATH}/${id}`
