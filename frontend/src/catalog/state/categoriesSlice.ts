import { createSlice, type Draft } from '@reduxjs/toolkit'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadCategoryIndex, loadCategoryPage } from '../application/categoryThunks'
import type { CatalogError, Category } from '../domain/category'

type LoadStatus = 'idle' | 'loading' | 'ready' | 'failed'

/** data-model.md → Estado (slice `categories`). Dados da loja ativa, só em memória. */
export interface CategoriesState {
  page: {
    status: LoadStatus
    /** Página pedida (vem do endereço). */
    number: number
    items: Category[]
    error: CatalogError | null
    /** Último pedido aceito; respostas de pedidos anteriores são ignoradas. */
    requestId: string | null
    /** Após trocar de loja, até a tela voltar o endereço para a página 1. */
    firstPageRequired: boolean
  }
  index: {
    status: LoadStatus
    items: Category[]
    /** A loja tem mais categorias que o teto carregado. */
    truncated: boolean
    error: CatalogError | null
    requestId: string | null
  }
}

export const initialCategoriesState: CategoriesState = {
  page: {
    status: 'idle',
    number: 1,
    items: [],
    error: null,
    requestId: null,
    firstPageRequired: false,
  },
  index: { status: 'idle', items: [], truncated: false, error: null, requestId: null },
}

// O domínio usa objetos somente leitura; o draft do Immer os aceita como valor novo.
const asDraft = (items: Category[]) => items as Draft<Category>[]

export const categoriesSlice = createSlice({
  name: 'categories',
  initialState: initialCategoriesState,
  reducers: {
    firstPageApplied(state) {
      state.page.firstPageRequired = false
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, (_, action) => ({
        ...initialCategoriesState,
        page: {
          ...initialCategoriesState.page,
          firstPageRequired: action.payload.reason === 'switch',
        },
      }))
      .addCase(sessionEnded, () => initialCategoriesState)
      .addCase(loadCategoryPage.pending, (state, action) => {
        state.page.status = 'loading'
        state.page.number = action.meta.arg.page
        state.page.requestId = action.meta.requestId
      })
      .addCase(loadCategoryPage.fulfilled, (state, action) => {
        if (state.page.requestId !== action.meta.requestId) return
        state.page.status = 'ready'
        state.page.items = asDraft(action.payload)
        state.page.error = null
      })
      .addCase(loadCategoryPage.rejected, (state, action) => {
        if (state.page.requestId !== action.meta.requestId || action.meta.discarded) return
        state.page.status = 'failed'
        state.page.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(loadCategoryIndex.pending, (state, action) => {
        state.index.status = 'loading'
        state.index.requestId = action.meta.requestId
      })
      .addCase(loadCategoryIndex.fulfilled, (state, action) => {
        if (state.index.requestId !== action.meta.requestId) return
        state.index.status = 'ready'
        state.index.items = asDraft(action.payload.items)
        state.index.truncated = action.payload.truncated
        state.index.error = null
      })
      .addCase(loadCategoryIndex.rejected, (state, action) => {
        if (state.index.requestId !== action.meta.requestId || action.meta.discarded) return
        state.index.status = 'failed'
        state.index.error = action.payload ?? { kind: 'unexpected' }
      })
  },
})

export const { firstPageApplied } = categoriesSlice.actions
