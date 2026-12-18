// Paginação comum às listas do catálogo. Sem dependência de React, Next, Redux ou HTTP.

/** Deslocamento máximo aceito pelas listagens (contrato v1.2.0). */
export const MAX_LIST_OFFSET = 10_000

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

export function pageOffset(page: number, size: number): number {
  return (page - 1) * size
}

/** A página pediria um deslocamento que o servidor recusa: a tela mostra o fim sem consultar. */
export function isBeyondOffsetLimit(page: number, size: number): boolean {
  return pageOffset(page, size) > MAX_LIST_OFFSET
}

/** A API não informa total: há próxima quando a atual veio completa e a seguinte cabe no limite. */
export function hasNextPage(count: number, page: number, size: number): boolean {
  return count === size && !isBeyondOffsetLimit(page + 1, size)
}
