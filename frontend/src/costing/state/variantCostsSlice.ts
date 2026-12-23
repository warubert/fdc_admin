import { createSlice, type Draft } from '@reduxjs/toolkit'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  fixStandardCost,
  loadProductCostSummary,
  loadStandardCost,
  loadStandardCostHistory,
  loadVariantCost,
} from '../application/variantCostThunks'
import { COSTING_PAGE_SIZE } from '../domain/costingPagination'
import { hasNextPage } from '../../catalog/domain/listPagination'
import type {
  ProductCostSummary,
  StandardCost,
  StandardCostSummary,
  VariantCost,
} from '../domain/variantCost'
import type { Loadable, LoadedPage } from './loadable'

/** data-model.md → slice `variantCosts`. Dados da loja ativa, só em memória. */
export interface VariantCostsState {
  costs: Record<string, Loadable<VariantCost>>
  standardHistory: Record<string, Loadable<LoadedPage<StandardCostSummary>>>
  standardCosts: Record<string, Loadable<StandardCost>>
  productSummaries: Record<string, Loadable<ProductCostSummary>>
}

export const initialVariantCostsState: VariantCostsState = {
  costs: {},
  standardHistory: {},
  standardCosts: {},
  productSummaries: {},
}

type Entries<T> = Record<string, Loadable<T>>

/** Início de uma consulta: mantém o valor anterior (sem piscar) e marca a requisição vigente. */
function start<T>(entries: Draft<Entries<T>>, key: string, requestId: string) {
  const previous = entries[key] as Loadable<T> | undefined
  entries[key] = { ...previous, status: 'loading', requestId } as Draft<Loadable<T>>
}

/** Fim com sucesso: só a requisição vigente grava (as obsoletas são ignoradas). */
function finish<T>(entries: Draft<Entries<T>>, key: string, requestId: string, value: T) {
  const entry = entries[key] as Loadable<T> | undefined
  if (entry?.requestId !== requestId) return
  entries[key] = { status: 'ready', value, requestId } as Draft<Loadable<T>>
}

/** Fim com falha: descartes (troca de loja ou de sessão) não gravam erro. */
function fail<T>(
  entries: Draft<Entries<T>>,
  key: string,
  requestId: string,
  discarded: boolean,
  error: Loadable<T>['error'],
) {
  const entry = entries[key] as Loadable<T> | undefined
  if (entry?.requestId !== requestId || discarded) return
  entries[key] = {
    status: 'failed',
    value: entry.value,
    error: error ?? { kind: 'unexpected' },
    requestId,
  } as Draft<Loadable<T>>
}

export const variantCostsSlice = createSlice({
  name: 'variantCosts',
  initialState: initialVariantCostsState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialVariantCostsState)
      .addCase(sessionEnded, () => initialVariantCostsState)
      .addCase(loadVariantCost.pending, (state, action) =>
        start(state.costs, action.meta.arg.variantId, action.meta.requestId),
      )
      .addCase(loadVariantCost.fulfilled, (state, action) =>
        finish(state.costs, action.meta.arg.variantId, action.meta.requestId, action.payload),
      )
      .addCase(loadVariantCost.rejected, (state, action) =>
        fail(
          state.costs,
          action.meta.arg.variantId,
          action.meta.requestId,
          action.meta.discarded ?? false,
          action.payload,
        ),
      )
      .addCase(loadStandardCostHistory.pending, (state, action) =>
        start(state.standardHistory, action.meta.arg.variantId, action.meta.requestId),
      )
      .addCase(loadStandardCostHistory.fulfilled, (state, action) =>
        finish(state.standardHistory, action.meta.arg.variantId, action.meta.requestId, {
          page: action.meta.arg.page,
          items: action.payload,
          hasNext: hasNextPage(action.payload.length, action.meta.arg.page, COSTING_PAGE_SIZE),
        }),
      )
      .addCase(loadStandardCostHistory.rejected, (state, action) =>
        fail(
          state.standardHistory,
          action.meta.arg.variantId,
          action.meta.requestId,
          action.meta.discarded ?? false,
          action.payload,
        ),
      )
      .addCase(loadStandardCost.pending, (state, action) =>
        start(state.standardCosts, action.meta.arg.id, action.meta.requestId),
      )
      .addCase(loadStandardCost.fulfilled, (state, action) =>
        finish(state.standardCosts, action.meta.arg.id, action.meta.requestId, action.payload),
      )
      .addCase(loadStandardCost.rejected, (state, action) =>
        fail(
          state.standardCosts,
          action.meta.arg.id,
          action.meta.requestId,
          action.meta.discarded ?? false,
          action.payload,
        ),
      )
      .addCase(loadProductCostSummary.pending, (state, action) =>
        start(state.productSummaries, action.meta.arg.productId, action.meta.requestId),
      )
      .addCase(loadProductCostSummary.fulfilled, (state, action) =>
        finish(
          state.productSummaries,
          action.meta.arg.productId,
          action.meta.requestId,
          action.payload,
        ),
      )
      .addCase(loadProductCostSummary.rejected, (state, action) =>
        fail(
          state.productSummaries,
          action.meta.arg.productId,
          action.meta.requestId,
          action.meta.discarded ?? false,
          action.payload,
        ),
      )
      // O padrão recém-fixado já é conhecido por inteiro; custo e histórico são reconsultados.
      .addCase(fixStandardCost.fulfilled, (state, action) => {
        state.standardCosts[action.payload.id] = { status: 'ready', value: action.payload }
      })
  },
})
