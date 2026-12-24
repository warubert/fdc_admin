import { createSlice, type Draft } from '@reduxjs/toolkit'
import { hasNextPage } from '../../catalog/domain/listPagination'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  loadItemValuation,
  loadValuationList,
  loadTenantTotals,
  loadValuationEntries,
  VALUATION_PAGE_SIZE,
} from '../application/valuationThunks'
import type {
  ItemValuation,
  ValuationEntry,
  ValuationItemKind,
  ValuationList,
  ValuationTotals,
} from '../domain/valuation'
import type { ValuationError } from '../domain/valuationError'

/** Consulta com estado próprio; `requestId` ignora respostas atrasadas. */
export interface Loadable<T> {
  status: 'idle' | 'loading' | 'ready' | 'failed'
  value?: T
  error?: ValuationError
  requestId?: string
}

export interface EntriesPage {
  page: number
  items: ValuationEntry[]
  hasNext: boolean
}

export interface ValuationListPage {
  page: number
  /** Filtros aplicados: `null` = todos. */
  itemKind: ValuationItemKind | null
  hasCost: boolean | null
  items: ItemValuation[]
  hasNext: boolean
  totals: ValuationList['totals']
}

/** Chave de `items` e `entries`: `${kind}:${id}`. */
export const itemKey = (kind: ValuationItemKind, id: string) => `${kind}:${id}` as const

/** data-model.md → slice `valuations`. Mutações não ficam aqui (a intenção vive no diálogo). */
export interface ValuationsState {
  items: Record<string, Loadable<ItemValuation>>
  entries: Record<string, Loadable<EntriesPage>>
  tenant: Loadable<{ totals: ValuationTotals }>
  itemList: Loadable<ValuationListPage>
}

export const initialValuationsState: ValuationsState = {
  items: {},
  entries: {},
  tenant: { status: 'idle' },
  itemList: { status: 'idle' },
}

const asDraft = <T>(value: T) => value as Draft<T>

const FAILED: ValuationError = { kind: 'unexpected' }

export const valuationsSlice = createSlice({
  name: 'valuations',
  initialState: initialValuationsState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialValuationsState)
      .addCase(sessionEnded, () => initialValuationsState)
      .addCase(loadItemValuation.pending, (state, action) => {
        const key = itemKey(action.meta.arg.kind, action.meta.arg.itemId)
        state.items[key] = {
          ...state.items[key],
          status: 'loading',
          requestId: action.meta.requestId,
        }
      })
      .addCase(loadItemValuation.fulfilled, (state, action) => {
        const key = itemKey(action.meta.arg.kind, action.meta.arg.itemId)
        if (state.items[key]?.requestId !== action.meta.requestId) return
        state.items[key] = {
          status: 'ready',
          value: asDraft(action.payload),
          requestId: action.meta.requestId,
        }
      })
      .addCase(loadItemValuation.rejected, (state, action) => {
        const key = itemKey(action.meta.arg.kind, action.meta.arg.itemId)
        if (state.items[key]?.requestId !== action.meta.requestId || action.meta.discarded) return
        state.items[key] = {
          ...state.items[key],
          status: 'failed',
          error: action.payload ?? FAILED,
        }
      })
      .addCase(loadValuationEntries.pending, (state, action) => {
        const key = itemKey(action.meta.arg.kind, action.meta.arg.itemId)
        state.entries[key] = {
          ...state.entries[key],
          status: 'loading',
          requestId: action.meta.requestId,
        }
      })
      .addCase(loadValuationEntries.fulfilled, (state, action) => {
        const key = itemKey(action.meta.arg.kind, action.meta.arg.itemId)
        if (state.entries[key]?.requestId !== action.meta.requestId) return
        const { page } = action.meta.arg
        state.entries[key] = {
          status: 'ready',
          value: {
            page,
            items: asDraft(action.payload),
            hasNext: hasNextPage(action.payload.length, page, VALUATION_PAGE_SIZE),
          },
          requestId: action.meta.requestId,
        }
      })
      .addCase(loadValuationEntries.rejected, (state, action) => {
        const key = itemKey(action.meta.arg.kind, action.meta.arg.itemId)
        if (state.entries[key]?.requestId !== action.meta.requestId || action.meta.discarded) {
          return
        }
        state.entries[key] = {
          ...state.entries[key],
          status: 'failed',
          error: action.payload ?? FAILED,
        }
      })
      .addCase(loadTenantTotals.pending, (state, action) => {
        state.tenant = { ...state.tenant, status: 'loading', requestId: action.meta.requestId }
      })
      .addCase(loadTenantTotals.fulfilled, (state, action) => {
        if (state.tenant.requestId !== action.meta.requestId) return
        state.tenant = {
          status: 'ready',
          value: { totals: action.payload.totals },
          requestId: action.meta.requestId,
        }
      })
      .addCase(loadTenantTotals.rejected, (state, action) => {
        if (state.tenant.requestId !== action.meta.requestId || action.meta.discarded) return
        state.tenant = { ...state.tenant, status: 'failed', error: action.payload ?? FAILED }
      })
      .addCase(loadValuationList.pending, (state, action) => {
        state.itemList = {
          ...state.itemList,
          status: 'loading',
          requestId: action.meta.requestId,
        }
      })
      .addCase(loadValuationList.fulfilled, (state, action) => {
        if (state.itemList.requestId !== action.meta.requestId) return
        const { page, itemKind, hasCost } = action.meta.arg
        state.itemList = {
          status: 'ready',
          value: {
            page,
            itemKind,
            hasCost,
            items: asDraft(action.payload.items),
            hasNext: hasNextPage(action.payload.items.length, page, VALUATION_PAGE_SIZE),
            totals: action.payload.totals,
          },
          requestId: action.meta.requestId,
        }
      })
      .addCase(loadValuationList.rejected, (state, action) => {
        if (state.itemList.requestId !== action.meta.requestId || action.meta.discarded) return
        state.itemList = {
          ...state.itemList,
          status: 'failed',
          error: action.payload ?? FAILED,
        }
      })
  },
})
