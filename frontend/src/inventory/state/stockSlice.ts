import { createSlice } from '@reduxjs/toolkit'
import { loadVariantPage } from '../../catalog/application/variantThunks'
import type { CatalogError } from '../../catalog/domain/category'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  loadStockMovements,
  loadVariantStock,
  MOVEMENTS_PAGE_SIZE,
  recordStockMovement,
} from '../application/stockThunks'
import type { StockMovement } from '../domain/stock'

/** data-model.md → `StockEntry`: situação do saldo de uma variante, só em memória. */
export type StockEntry =
  | { status: 'loading'; requestId: string }
  | { status: 'ready'; quantity: number; requestId: string }
  | { status: 'failed'; error: CatalogError; requestId: string }

/** data-model.md → `MovementsState`: página atual do histórico da variante aberta. */
export interface MovementsState {
  variantId: string | null
  /** Base 1. */
  page: number
  status: 'idle' | 'loading' | 'ready' | 'failed'
  items: StockMovement[]
  hasNext: boolean
  error: CatalogError | null
  requestId: string | null
}

/** Slice `stock`: saldos por variante e histórico da variante aberta. */
export interface StockState {
  balances: Record<string, StockEntry>
  movements: MovementsState
}

export const initialStockState: StockState = {
  balances: {},
  movements: {
    variantId: null,
    page: 1,
    status: 'idle',
    items: [],
    hasNext: false,
    error: null,
    requestId: null,
  },
}

export const stockSlice = createSlice({
  name: 'stock',
  initialState: initialStockState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialStockState)
      .addCase(sessionEnded, () => initialStockState)
      // Troca de produto, de página ou recarga da lista: os saldos anteriores não valem mais.
      .addCase(loadVariantPage.pending, (state) => {
        state.balances = {}
      })
      .addCase(loadVariantStock.pending, (state, action) => {
        state.balances[action.meta.arg.variantId] = {
          status: 'loading',
          requestId: action.meta.requestId,
        }
      })
      .addCase(loadVariantStock.fulfilled, (state, action) => {
        const { variantId } = action.meta.arg
        const { requestId } = action.meta
        if (state.balances[variantId]?.requestId !== requestId) return
        state.balances[variantId] = {
          status: 'ready',
          quantity: action.payload.quantity,
          requestId,
        }
      })
      .addCase(loadVariantStock.rejected, (state, action) => {
        const { variantId } = action.meta.arg
        const { requestId } = action.meta
        if (state.balances[variantId]?.requestId !== requestId || action.meta.discarded) return
        state.balances[variantId] = {
          status: 'failed',
          error: action.payload ?? { kind: 'unexpected' },
          requestId,
        }
      })
      // O `balance_after` é o saldo autoritativo da mesma transação (research.md R5).
      .addCase(recordStockMovement.fulfilled, (state, action) => {
        state.balances[action.meta.arg.variantId] = {
          status: 'ready',
          quantity: action.payload.balanceAfter,
          requestId: action.meta.requestId,
        }
      })
      .addCase(loadStockMovements.pending, (state, action) => {
        state.movements = {
          variantId: action.meta.arg.variantId,
          page: action.meta.arg.page,
          status: 'loading',
          items: [],
          hasNext: false,
          error: null,
          requestId: action.meta.requestId,
        }
      })
      .addCase(loadStockMovements.fulfilled, (state, action) => {
        if (state.movements.requestId !== action.meta.requestId) return
        state.movements.status = 'ready'
        state.movements.items = action.payload
        state.movements.hasNext = action.payload.length === MOVEMENTS_PAGE_SIZE
        state.movements.error = null
      })
      .addCase(loadStockMovements.rejected, (state, action) => {
        if (state.movements.requestId !== action.meta.requestId || action.meta.discarded) return
        state.movements.status = 'failed'
        state.movements.error = action.payload ?? { kind: 'unexpected' }
      })
  },
})
