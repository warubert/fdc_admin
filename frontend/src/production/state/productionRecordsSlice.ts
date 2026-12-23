import { createSlice, type Draft } from '@reduxjs/toolkit'
import { hasNextPage } from '../../catalog/domain/listPagination'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadOutputs, loadRecords } from '../application/recordThunks'
import { RECORDS_PAGE_SIZE } from '../domain/productionPagination'
import type { ProductionOutput, ProductionRecord, RecordKind } from '../domain/productionRecord'
import type { Loadable, LoadedPage } from './loadable'

export interface OutputsPage extends LoadedPage<ProductionOutput> {
  total: number
}

/** data-model.md → slice `productionRecords`. Dados da loja ativa, só em memória. */
export interface ProductionRecordsState {
  records: Record<string, Loadable<LoadedPage<ProductionRecord>>>
  outputs: Record<string, Loadable<OutputsPage>>
}

export const initialProductionRecordsState: ProductionRecordsState = {
  records: {},
  outputs: {},
}

export const recordsKey = (orderId: string, kind: RecordKind) => `${orderId}:${kind}`

type Entries<T> = Record<string, Loadable<T>>

function start<T>(entries: Draft<Entries<T>>, key: string, requestId: string) {
  const previous = entries[key] as Loadable<T> | undefined
  entries[key] = { ...previous, status: 'loading', requestId } as Draft<Loadable<T>>
}

function finish<T>(entries: Draft<Entries<T>>, key: string, requestId: string, value: T) {
  const entry = entries[key] as Loadable<T> | undefined
  if (entry?.requestId !== requestId) return
  entries[key] = { status: 'ready', value, requestId } as Draft<Loadable<T>>
}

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

export const productionRecordsSlice = createSlice({
  name: 'productionRecords',
  initialState: initialProductionRecordsState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialProductionRecordsState)
      .addCase(sessionEnded, () => initialProductionRecordsState)
      .addCase(loadRecords.pending, (state, action) =>
        start(
          state.records,
          recordsKey(action.meta.arg.orderId, action.meta.arg.kind),
          action.meta.requestId,
        ),
      )
      .addCase(loadRecords.fulfilled, (state, action) =>
        finish(
          state.records,
          recordsKey(action.meta.arg.orderId, action.meta.arg.kind),
          action.meta.requestId,
          {
            page: action.meta.arg.page,
            items: action.payload,
            hasNext: hasNextPage(action.payload.length, action.meta.arg.page, RECORDS_PAGE_SIZE),
          },
        ),
      )
      .addCase(loadRecords.rejected, (state, action) =>
        fail(
          state.records,
          recordsKey(action.meta.arg.orderId, action.meta.arg.kind),
          action.meta.requestId,
          action.meta.discarded ?? false,
          action.payload,
        ),
      )
      .addCase(loadOutputs.pending, (state, action) =>
        start(state.outputs, action.meta.arg.orderId, action.meta.requestId),
      )
      .addCase(loadOutputs.fulfilled, (state, action) =>
        finish(state.outputs, action.meta.arg.orderId, action.meta.requestId, {
          page: action.meta.arg.page,
          items: action.payload.items,
          total: action.payload.total,
          hasNext: action.meta.arg.page * RECORDS_PAGE_SIZE < action.payload.total,
        }),
      )
      .addCase(loadOutputs.rejected, (state, action) =>
        fail(
          state.outputs,
          action.meta.arg.orderId,
          action.meta.requestId,
          action.meta.discarded ?? false,
          action.payload,
        ),
      )
  },
})
