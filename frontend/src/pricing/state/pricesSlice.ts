import { createSlice } from '@reduxjs/toolkit'
import { loadVariantPage } from '../../catalog/application/variantThunks'
import type { CatalogError } from '../../catalog/domain/category'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadVariantPrice, setVariantPrice } from '../application/priceThunks'
import type { Amount } from '../domain/price'

/** data-model.md → `PriceEntry`: situação do preço de uma variante, só em memória. */
export type PriceEntry =
  | { status: 'loading'; requestId: string }
  | { status: 'priced'; amount: Amount; requestId: string }
  | { status: 'missing'; requestId: string }
  | { status: 'failed'; error: CatalogError; requestId: string }

/** Slice `prices`: preços das variantes da página aberta, por id da variante. */
export interface PricesState {
  entries: Record<string, PriceEntry>
}

export const initialPricesState: PricesState = { entries: {} }

export const pricesSlice = createSlice({
  name: 'prices',
  initialState: initialPricesState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialPricesState)
      .addCase(sessionEnded, () => initialPricesState)
      // Troca de produto, de página ou recarga da lista: os preços anteriores não valem mais.
      .addCase(loadVariantPage.pending, () => initialPricesState)
      .addCase(loadVariantPrice.pending, (state, action) => {
        state.entries[action.meta.arg.variantId] = {
          status: 'loading',
          requestId: action.meta.requestId,
        }
      })
      .addCase(loadVariantPrice.fulfilled, (state, action) => {
        const { variantId } = action.meta.arg
        const { requestId } = action.meta
        if (state.entries[variantId]?.requestId !== requestId) return
        state.entries[variantId] = action.payload
          ? { status: 'priced', amount: action.payload.amount, requestId }
          : { status: 'missing', requestId }
      })
      .addCase(loadVariantPrice.rejected, (state, action) => {
        const { variantId } = action.meta.arg
        const { requestId } = action.meta
        if (state.entries[variantId]?.requestId !== requestId || action.meta.discarded) return
        state.entries[variantId] = {
          status: 'failed',
          error: action.payload ?? { kind: 'unexpected' },
          requestId,
        }
      })
      // O `204` confirma o valor enviado: a linha o mostra sem nova consulta (FR-012).
      .addCase(setVariantPrice.fulfilled, (state, action) => {
        state.entries[action.meta.arg.variantId] = {
          status: 'priced',
          amount: action.meta.arg.amount,
          requestId: action.meta.requestId,
        }
      })
  },
})
