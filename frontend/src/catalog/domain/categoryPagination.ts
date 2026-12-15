// Paginação das categorias. Sem dependência de React, Next, Redux ou HTTP.

/** Itens por página da lista (data-model.md → Paginação). */
export const CATEGORY_PAGE_SIZE = 25
/** Itens por consulta ao montar o índice completo (máximo do contrato). */
export const INDEX_PAGE_SIZE = 100
/** Consultas no máximo para o índice: teto de 1.000 categorias. */
export const INDEX_MAX_PAGES = 10

const VALID_PAGE = /^[1-9][0-9]*$/

/**
 * Lê o número da página do endereço. Ausente → 1; inválido → 1 com `normalized` para a tela
 * corrigir o endereço.
 */
export function parsePageParam(raw: string | null | undefined): {
  page: number
  normalized: boolean
} {
  if (raw === null || raw === undefined) return { page: 1, normalized: false }
  if (!VALID_PAGE.test(raw)) return { page: 1, normalized: true }
  const page = Number(raw)
  if (!Number.isSafeInteger(page)) return { page: 1, normalized: true }
  return { page, normalized: false }
}

export function pageOffset(page: number): number {
  return (page - 1) * CATEGORY_PAGE_SIZE
}

/** A API não informa total: há próxima página quando a atual veio completa. */
export function hasNextPage(count: number): boolean {
  return count === CATEGORY_PAGE_SIZE
}

/** Página a exibir depois de uma exclusão que deixou `remaining` itens na página atual. */
export function pageAfterDelete(page: number, remaining: number): number {
  return remaining === 0 && page > 1 ? page - 1 : page
}
