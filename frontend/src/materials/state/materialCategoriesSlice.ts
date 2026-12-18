import { createSlice, type Draft } from '@reduxjs/toolkit'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import type { CatalogError } from '../../catalog/domain/category'
import {
  loadMaterialCategoryIndex,
  loadMaterialCategoryPage,
} from '../application/materialCategoryThunks'
import type { MaterialCategory } from '../domain/materialCategory'

type LoadStatus = 'idle' | 'loading' | 'ready' | 'failed'

/** data-model.md → slice `materialCategories`. Dados da loja ativa, só em memória. */
export interface MaterialCategoriesState {
  page: {
    status: LoadStatus
    /** Página pedida (vem do endereço). */
    number: number
    items: MaterialCategory[]
    error: CatalogError | null
    /** Último pedido aceito; respostas de pedidos anteriores são ignoradas. */
    requestId: string | null
    /** Após trocar de loja, até a tela voltar o endereço para a página 1. */
    firstPageRequired: boolean
  }
  index: {
    status: LoadStatus
    items: MaterialCategory[]
    /** A loja tem mais categorias que o teto carregado. */
    truncated: boolean
    error: CatalogError | null
    requestId: string | null
  }
}

export const initialMaterialCategoriesState: MaterialCategoriesState = {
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

const asDraft = (items: MaterialCategory[]) => items as Draft<MaterialCategory>[]

export const materialCategoriesSlice = createSlice({
  name: 'materialCategories',
  initialState: initialMaterialCategoriesState,
  reducers: {
    materialCategoriesFirstPageApplied(state) {
      state.page.firstPageRequired = false
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, (_, action) => ({
        ...initialMaterialCategoriesState,
        page: {
          ...initialMaterialCategoriesState.page,
          firstPageRequired: action.payload.reason === 'switch',
        },
      }))
      .addCase(sessionEnded, () => initialMaterialCategoriesState)
      .addCase(loadMaterialCategoryPage.pending, (state, action) => {
        state.page.status = 'loading'
        state.page.number = action.meta.arg.page
        state.page.requestId = action.meta.requestId
      })
      .addCase(loadMaterialCategoryPage.fulfilled, (state, action) => {
        if (state.page.requestId !== action.meta.requestId) return
        state.page.status = 'ready'
        state.page.items = asDraft(action.payload)
        state.page.error = null
      })
      .addCase(loadMaterialCategoryPage.rejected, (state, action) => {
        if (state.page.requestId !== action.meta.requestId || action.meta.discarded) return
        state.page.status = 'failed'
        state.page.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(loadMaterialCategoryIndex.pending, (state, action) => {
        state.index.status = 'loading'
        state.index.requestId = action.meta.requestId
      })
      .addCase(loadMaterialCategoryIndex.fulfilled, (state, action) => {
        if (state.index.requestId !== action.meta.requestId) return
        state.index.status = 'ready'
        state.index.items = asDraft(action.payload.items)
        state.index.truncated = action.payload.truncated
        state.index.error = null
      })
      .addCase(loadMaterialCategoryIndex.rejected, (state, action) => {
        if (state.index.requestId !== action.meta.requestId || action.meta.discarded) return
        state.index.status = 'failed'
        state.index.error = action.payload ?? { kind: 'unexpected' }
      })
  },
})

export const { materialCategoriesFirstPageApplied } = materialCategoriesSlice.actions
