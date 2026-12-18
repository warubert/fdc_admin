import type { MaterialCategory, MaterialCategoryInput } from '../domain/materialCategory'
import {
  MATERIAL_CATEGORY_INDEX_MAX_PAGES,
  MATERIAL_CATEGORY_INDEX_PAGE_SIZE,
  MATERIAL_CATEGORY_PAGE_SIZE,
  materialCategoryPageOffset,
} from '../domain/materialsPagination'
import { createMaterialCategoryThunk, DISCARDED, settle } from './materialsThunk'

/** Página `page` (base 1) da lista, na ordem do servidor. */
export const loadMaterialCategoryPage = createMaterialCategoryThunk<
  MaterialCategory[],
  { page: number }
>('materialCategories/loadPage', async ({ page }, tools) => {
  const { extra, rejectWithValue, fulfillWithValue } = tools
  const outcome = await settle(tools, () =>
    extra.materialCategoryGateway.list(
      { limit: MATERIAL_CATEGORY_PAGE_SIZE, offset: materialCategoryPageOffset(page) },
      extra.requestScope.signal(),
    ),
  )
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return fulfillWithValue(outcome.result.value)
})

/**
 * Índice das categorias para o formulário de material: páginas de 100 até uma página incompleta
 * ou até o teto de 1.000 (`truncated` quando a última veio completa; research R6).
 */
export const loadMaterialCategoryIndex = createMaterialCategoryThunk<
  { items: MaterialCategory[]; truncated: boolean },
  void
>('materialCategories/loadIndex', async (_, tools) => {
  const { extra, rejectWithValue, fulfillWithValue } = tools
  const items: MaterialCategory[] = []
  for (let page = 0; page < MATERIAL_CATEGORY_INDEX_MAX_PAGES; page += 1) {
    const outcome = await settle(tools, () =>
      extra.materialCategoryGateway.list(
        {
          limit: MATERIAL_CATEGORY_INDEX_PAGE_SIZE,
          offset: page * MATERIAL_CATEGORY_INDEX_PAGE_SIZE,
        },
        extra.requestScope.signal(),
      ),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    items.push(...outcome.result.value)
    if (outcome.result.value.length < MATERIAL_CATEGORY_INDEX_PAGE_SIZE) {
      return fulfillWithValue({ items, truncated: false })
    }
  }
  return fulfillWithValue({ items, truncated: true })
})

/** Cria a categoria; nunca repete o envio. */
export const createMaterialCategory = createMaterialCategoryThunk<
  MaterialCategory,
  MaterialCategoryInput
>('materialCategories/create', async (input, tools) => {
  const { extra, rejectWithValue, fulfillWithValue } = tools
  const outcome = await settle(tools, () => extra.materialCategoryGateway.create(input))
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return fulfillWithValue(outcome.result.value)
})

export const renameMaterialCategory = createMaterialCategoryThunk<
  MaterialCategory,
  { id: string; input: MaterialCategoryInput }
>('materialCategories/rename', async ({ id, input }, tools) => {
  const { extra, rejectWithValue, fulfillWithValue } = tools
  const outcome = await settle(tools, () => extra.materialCategoryGateway.rename(id, input))
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return fulfillWithValue(outcome.result.value)
})

/** Exclui a categoria (o servidor recusa se houver materiais). */
export const deleteMaterialCategory = createMaterialCategoryThunk<void, { id: string }>(
  'materialCategories/delete',
  async ({ id }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle(tools, () => extra.materialCategoryGateway.remove(id))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(undefined)
  },
)
