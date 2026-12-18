import { createSlice, type Draft } from '@reduxjs/toolkit'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadVariantPage, locateVariant } from '../application/variantThunks'
import type { CatalogError } from '../domain/category'
import type { Variant } from '../domain/variant'

type LoadStatus = 'idle' | 'loading' | 'ready' | 'failed'

/** data-model.md → Slice `variants`: variantes do produto aberto, só em memória. */
export interface VariantsState {
  productId: string | null
  /** Página carregada; a página pedida é estado local da tela (research R12). */
  page: number
  status: LoadStatus
  items: Variant[]
  error: CatalogError | null
  requestId: string | null
  /** Variante aberta pela página de estoque (data-model.md → `variantsSlice.located`). */
  located: LocatedVariant
}

export type LocatedVariant =
  | { status: 'idle' }
  | { status: 'loading'; productId: string; variantId: string; requestId: string }
  | { status: 'found'; productId: string; variant: Variant }
  | { status: 'failed'; productId: string; variantId: string; error: CatalogError }

export const initialVariantsState: VariantsState = {
  productId: null,
  page: 1,
  status: 'idle',
  items: [],
  error: null,
  requestId: null,
  located: { status: 'idle' },
}

export const variantsSlice = createSlice({
  name: 'variants',
  initialState: initialVariantsState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialVariantsState)
      .addCase(sessionEnded, () => initialVariantsState)
      .addCase(loadVariantPage.pending, (state, action) => {
        const { productId } = action.meta.arg
        if (state.productId !== productId) {
          state.items = []
          state.page = 1
          state.error = null
        }
        state.productId = productId
        state.status = 'loading'
        state.requestId = action.meta.requestId
      })
      .addCase(loadVariantPage.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.status = 'ready'
        state.page = action.meta.arg.page
        state.items = action.payload as Draft<Variant>[]
        state.error = null
      })
      .addCase(loadVariantPage.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId || action.meta.discarded) return
        state.status = 'failed'
        state.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(locateVariant.pending, (state, action) => {
        state.located = {
          status: 'loading',
          productId: action.meta.arg.productId,
          variantId: action.meta.arg.variantId,
          requestId: action.meta.requestId,
        }
      })
      .addCase(locateVariant.fulfilled, (state, action) => {
        if (state.located.status !== 'loading' || state.located.requestId !== action.meta.requestId)
          return
        state.located = {
          status: 'found',
          productId: action.meta.arg.productId,
          variant: action.payload as Draft<Variant>,
        }
      })
      .addCase(locateVariant.rejected, (state, action) => {
        if (
          state.located.status !== 'loading' ||
          state.located.requestId !== action.meta.requestId ||
          action.meta.discarded
        )
          return
        state.located = {
          status: 'failed',
          productId: action.meta.arg.productId,
          variantId: action.meta.arg.variantId,
          error: action.payload ?? { kind: 'unexpected' },
        }
      })
  },
})
