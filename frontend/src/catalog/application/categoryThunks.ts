import type { Category, CategoryInput } from '../domain/category'
import {
  CATEGORY_PAGE_SIZE,
  INDEX_MAX_PAGES,
  INDEX_PAGE_SIZE,
  pageOffset,
} from '../domain/categoryPagination'
import { createCatalogThunk, DISCARDED, settle } from './catalogThunk'

export type { CatalogRejectedMeta } from './catalogThunk'

/** Página `page` da lista, na ordem do servidor. */
export const loadCategoryPage = createCatalogThunk<Category[], { page: number }>(
  'categories/loadPage',
  async ({ page }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle(tools, () =>
      extra.categoryGateway.list(
        { limit: CATEGORY_PAGE_SIZE, offset: pageOffset(page) },
        extra.requestScope.signal(),
      ),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(outcome.result.value)
  },
)

/**
 * Índice das categorias da loja para opções e nomes de pai: percorre páginas de 100 até uma
 * página incompleta ou até o teto de 1.000 (`truncated` quando a última veio completa).
 */
export const loadCategoryIndex = createCatalogThunk<
  { items: Category[]; truncated: boolean },
  void
>('categories/loadIndex', async (_, tools) => {
  const { extra, rejectWithValue, fulfillWithValue } = tools
  const items: Category[] = []
  for (let page = 0; page < INDEX_MAX_PAGES; page += 1) {
    const outcome = await settle(tools, () =>
      extra.categoryGateway.list(
        { limit: INDEX_PAGE_SIZE, offset: page * INDEX_PAGE_SIZE },
        extra.requestScope.signal(),
      ),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    items.push(...outcome.result.value)
    if (outcome.result.value.length < INDEX_PAGE_SIZE) {
      return fulfillWithValue({ items, truncated: false })
    }
  }
  return fulfillWithValue({ items, truncated: true })
})

/** Cria a categoria; nunca repete o envio. */
export const createCategory = createCatalogThunk<{ id: string }, CategoryInput>(
  'categories/create',
  async (input, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle(tools, () => extra.categoryGateway.create(input))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(outcome.result.value)
  },
)

/** Altera nome, slug e pai; nunca repete o envio. */
export const updateCategory = createCatalogThunk<void, { id: string; input: CategoryInput }>(
  'categories/update',
  async ({ id, input }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle(tools, () => extra.categoryGateway.update(id, input))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(undefined)
  },
)

/** Exclui a categoria (o servidor recusa se houver subcategorias ou produtos). */
export const deleteCategory = createCatalogThunk<void, { id: string }>(
  'categories/delete',
  async ({ id }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle(tools, () => extra.categoryGateway.remove(id))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(undefined)
  },
)
