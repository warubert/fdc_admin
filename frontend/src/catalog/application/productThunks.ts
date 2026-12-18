import type { Category } from '../domain/category'
import { pageOffset } from '../domain/listPagination'
import type { Product, ProductInput, ProductStatus } from '../domain/product'
import { PRODUCT_PAGE_SIZE } from '../domain/productPagination'
import { createProductThunk, DISCARDED, settle } from './catalogThunk'

// Consultas usam o sinal do escopo de requisições; mutações não recebem sinal, nunca são
// repetidas e não alteram os dados dos slices (contracts/products-state.md).

/** Página `page` da lista, filtrada pelo estado (ou todos), na ordem do servidor. */
export const loadProductPage = createProductThunk<
  Product[],
  { page: number; status: ProductStatus | null }
>('products/loadPage', async ({ page, status }, tools) => {
  const { extra, rejectWithValue } = tools
  const outcome = await settle(tools, () =>
    extra.productGateway.list(
      { limit: PRODUCT_PAGE_SIZE, offset: pageOffset(page, PRODUCT_PAGE_SIZE), status },
      extra.requestScope.signal(),
    ),
  )
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return outcome.result.value
})

/** Produto aberto na página própria. */
export const loadProduct = createProductThunk<Product, { productId: string }>(
  'products/load',
  async ({ productId }, tools) => {
    const { extra, rejectWithValue } = tools
    const outcome = await settle(tools, () =>
      extra.productGateway.get(productId, extra.requestScope.signal()),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return outcome.result.value
  },
)

/** Cria o produto em rascunho; nunca repete o envio. */
export const createProduct = createProductThunk<{ id: string }, ProductInput>(
  'products/create',
  async (input, tools) => {
    const { extra, rejectWithValue } = tools
    const outcome = await settle(tools, () => extra.productGateway.create(input))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return outcome.result.value
  },
)

/** Altera nome e slug; nunca repete o envio. */
export const updateProduct = createProductThunk<void, { productId: string; input: ProductInput }>(
  'products/update',
  async ({ productId, input }, tools) => {
    const { extra, rejectWithValue } = tools
    const outcome = await settle(tools, () => extra.productGateway.update(productId, input))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  },
)

/** Ativa ou reativa; o servidor exige ao menos uma variante ativa. */
export const activateProduct = createProductThunk<void, { productId: string }>(
  'products/activate',
  async ({ productId }, tools) => {
    const { extra, rejectWithValue } = tools
    const outcome = await settle(tools, () => extra.productGateway.activate(productId))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  },
)

export const archiveProduct = createProductThunk<void, { productId: string }>(
  'products/archive',
  async ({ productId }, tools) => {
    const { extra, rejectWithValue } = tools
    const outcome = await settle(tools, () => extra.productGateway.archive(productId))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  },
)

/** Lista completa das categorias associadas ao produto. */
export const loadProductCategories = createProductThunk<Category[], { productId: string }>(
  'products/loadCategories',
  async ({ productId }, tools) => {
    const { extra, rejectWithValue } = tools
    const outcome = await settle(tools, () =>
      extra.productGateway.listCategories(productId, extra.requestScope.signal()),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return outcome.result.value
  },
)

/** Substitui todas as associações pela lista completa; vazia remove todas. */
export const replaceProductCategories = createProductThunk<
  void,
  { productId: string; categoryIds: readonly string[] }
>('products/replaceCategories', async ({ productId, categoryIds }, tools) => {
  const { extra, rejectWithValue } = tools
  const outcome = await settle(tools, () =>
    extra.productGateway.replaceCategories(productId, categoryIds),
  )
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
})
