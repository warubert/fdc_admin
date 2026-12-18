// Paginação das categorias. Sem dependência de React, Next, Redux ou HTTP.
import {
  hasNextPage as commonHasNextPage,
  pageOffset as commonPageOffset,
  parsePageParam,
} from './listPagination'

/** Itens por página da lista (data-model.md → Paginação). */
export const CATEGORY_PAGE_SIZE = 25
/** Itens por consulta ao montar o índice completo (máximo do contrato). */
export const INDEX_PAGE_SIZE = 100
/** Consultas no máximo para o índice: teto de 1.000 categorias. */
export const INDEX_MAX_PAGES = 10

export { parsePageParam }

export function pageOffset(page: number): number {
  return commonPageOffset(page, CATEGORY_PAGE_SIZE)
}

/**
 * A API não informa total: há próxima página quando a atual veio completa e a seguinte
 * respeita o deslocamento máximo (FR-031).
 */
export function hasNextPage(count: number, page = 1): boolean {
  return commonHasNextPage(count, page, CATEGORY_PAGE_SIZE)
}

/** Página a exibir depois de uma exclusão que deixou `remaining` itens na página atual. */
export function pageAfterDelete(page: number, remaining: number): number {
  return remaining === 0 && page > 1 ? page - 1 : page
}
