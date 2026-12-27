import { createSlice, type Draft } from '@reduxjs/toolkit'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  createProduct,
  loadProduct,
  loadProductCategories,
  loadProductPage,
} from '../application/productThunks'
import { removeEntityPhoto, uploadEntityPhoto } from '../../media/application/entityPhotoThunks'
import type { EntityPhoto } from '../../media/domain/entityPhoto'
import type { CatalogError, Category } from '../domain/category'
import type { Product, ProductStatus } from '../domain/product'

type LoadStatus = 'idle' | 'loading' | 'ready' | 'failed'

/** data-model.md → Estado (slice `products`). Dados da loja ativa, só em memória. */
export interface ProductsState {
  list: {
    status: LoadStatus
    /** Página pedida (vem do endereço). */
    page: number
    statusFilter: ProductStatus | null
    items: Product[]
    error: CatalogError | null
    /** Último pedido aceito; respostas de pedidos anteriores são ignoradas. */
    requestId: string | null
    /** Após trocar de loja, até a tela voltar o endereço para a página 1 sem filtro. */
    firstPageRequired: boolean
  }
  current: {
    productId: string | null
    status: LoadStatus
    product: Product | null
    /** `not_found` → produto não disponível. */
    error: CatalogError | null
    requestId: string | null
  }
  /** Categorias associadas ao produto aberto, na ordem do servidor. */
  categories: {
    productId: string | null
    status: LoadStatus
    items: Category[]
    error: CatalogError | null
    requestId: string | null
  }
  /** Após trocar de loja, a página do produto volta à lista. */
  listRequired: boolean
  /** Aviso a exibir uma única vez na página do produto. */
  notice: { productId: string; kind: 'created' } | null
}

export const initialProductsState: ProductsState = {
  list: {
    status: 'idle',
    page: 1,
    statusFilter: null,
    items: [],
    error: null,
    requestId: null,
    firstPageRequired: false,
  },
  current: { productId: null, status: 'idle', product: null, error: null, requestId: null },
  categories: { productId: null, status: 'idle', items: [], error: null, requestId: null },
  listRequired: false,
  notice: null,
}

// O domínio usa objetos somente leitura; o draft do Immer os aceita como valor novo.
const asDraft = <T>(value: T) => value as Draft<T>

/** Aplica a foto nova (ou a remoção) ao produto aberto e ao item da lista. */
function applyPhoto(state: Draft<ProductsState>, id: string, photo: EntityPhoto | null) {
  if (state.current.product?.id === id) state.current.product.photo = asDraft(photo)
  const item = state.list.items.find((product) => product.id === id)
  if (item) item.photo = asDraft(photo)
}

export const productsSlice = createSlice({
  name: 'products',
  initialState: initialProductsState,
  reducers: {
    productFirstPageApplied(state) {
      state.list.firstPageRequired = false
    },
    productListApplied(state) {
      state.listRequired = false
    },
    productNoticeShown(state) {
      state.notice = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, (_, action) => {
        const switched = action.payload.reason === 'switch'
        return {
          ...initialProductsState,
          list: { ...initialProductsState.list, firstPageRequired: switched },
          listRequired: switched,
        }
      })
      .addCase(sessionEnded, () => initialProductsState)
      .addCase(loadProductPage.pending, (state, action) => {
        state.list.status = 'loading'
        state.list.page = action.meta.arg.page
        state.list.statusFilter = action.meta.arg.status
        state.list.requestId = action.meta.requestId
      })
      .addCase(loadProductPage.fulfilled, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return
        state.list.status = 'ready'
        state.list.items = asDraft(action.payload)
        state.list.error = null
      })
      .addCase(loadProductPage.rejected, (state, action) => {
        if (state.list.requestId !== action.meta.requestId || action.meta.discarded) return
        state.list.status = 'failed'
        state.list.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(loadProduct.pending, (state, action) => {
        const { productId } = action.meta.arg
        if (state.current.productId !== productId) {
          state.current.product = null
          state.current.error = null
          if (state.categories.productId !== productId) {
            state.categories = initialProductsState.categories
          }
        }
        state.current.productId = productId
        state.current.status = 'loading'
        state.current.requestId = action.meta.requestId
      })
      .addCase(loadProduct.fulfilled, (state, action) => {
        if (state.current.requestId !== action.meta.requestId) return
        state.current.status = 'ready'
        state.current.product = asDraft(action.payload)
        state.current.error = null
      })
      .addCase(loadProduct.rejected, (state, action) => {
        if (state.current.requestId !== action.meta.requestId || action.meta.discarded) return
        const error = action.payload ?? { kind: 'unexpected' }
        state.current.status = 'failed'
        state.current.error = error
        if (error.kind === 'not_found') state.current.product = null
      })
      .addCase(loadProductCategories.pending, (state, action) => {
        const { productId } = action.meta.arg
        if (state.categories.productId !== productId) {
          state.categories.items = []
          state.categories.error = null
        }
        state.categories.productId = productId
        state.categories.status = 'loading'
        state.categories.requestId = action.meta.requestId
      })
      .addCase(loadProductCategories.fulfilled, (state, action) => {
        if (state.categories.requestId !== action.meta.requestId) return
        state.categories.status = 'ready'
        state.categories.items = asDraft(action.payload)
        state.categories.error = null
      })
      .addCase(loadProductCategories.rejected, (state, action) => {
        if (state.categories.requestId !== action.meta.requestId || action.meta.discarded) return
        state.categories.status = 'failed'
        state.categories.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(uploadEntityPhoto.fulfilled, (state, action) => {
        const { owner, id } = action.meta.arg
        if (owner === 'product') applyPhoto(state, id, action.payload)
      })
      .addCase(removeEntityPhoto.fulfilled, (state, action) => {
        const { owner, id } = action.meta.arg
        if (owner === 'product') applyPhoto(state, id, null)
      })
      .addCase(createProduct.fulfilled, (state, action) => {
        state.notice = { productId: action.payload.id, kind: 'created' }
      })
  },
})

export const { productFirstPageApplied, productListApplied, productNoticeShown } =
  productsSlice.actions
