import { RESOURCE_INDEX_MAX_PAGES, RESOURCE_INDEX_PAGE_SIZE } from '../domain/resourcesPagination'
import type { PageRequest } from './ports'

type Outcome<T, E> = { ok: true; value: T } | { ok: false; error: E }

export interface ResourceIndex<T> {
  readonly items: T[]
  /** O teto de páginas foi atingido: podem existir itens não carregados. */
  readonly truncated: boolean
}

/**
 * Índice de opções (research R9): páginas de 100, sem filtro de estado, até uma página
 * incompleta ou o teto de 1.000 itens (`truncated`). `PageRequest` com `status: null`.
 */
export async function loadIndexPages<T, E>(
  page: (request: PageRequest & { status: null }) => Promise<Outcome<T[], E>>,
): Promise<Outcome<ResourceIndex<T>, E>> {
  const items: T[] = []
  for (let index = 0; index < RESOURCE_INDEX_MAX_PAGES; index += 1) {
    const request: PageRequest & { status: null } = {
      limit: RESOURCE_INDEX_PAGE_SIZE,
      offset: index * RESOURCE_INDEX_PAGE_SIZE,
      status: null,
    }
    const result = await page(request)
    if (!result.ok) return result
    items.push(...result.value)
    if (result.value.length < RESOURCE_INDEX_PAGE_SIZE) {
      return { ok: true, value: { items, truncated: false } }
    }
  }
  return { ok: true, value: { items, truncated: true } }
}
