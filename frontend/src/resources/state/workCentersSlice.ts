import { createSlice, type Draft } from '@reduxjs/toolkit'
import { hasNextPage } from '../../catalog/domain/listPagination'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  createWorkCenter,
  loadWorkCenter,
  loadWorkCenterIndex,
  loadWorkCenterPage,
  setWorkCenterStatus,
  updateWorkCenter,
} from '../application/workCenterThunks'
import type { ResourceStatusFilter, WorkCenter } from '../domain/resource'
import type { ResourceError } from '../domain/resourceError'
import { RESOURCE_PAGE_SIZE } from '../domain/resourcesPagination'

export type LoadState = 'idle' | 'loading' | 'ready' | 'failed'

/** data-model.md → slice `workCenters`. Dados da loja ativa, só em memória. */
export interface WorkCentersState {
  list: {
    page: number
    status: ResourceStatusFilter
    items: WorkCenter[]
    hasNext: boolean
    load: LoadState
    error: ResourceError | null
    requestId: string | null
  }
  /** Todos os centros (qualquer estado): formulário de máquina, filtro e indicação de inativo. */
  index: {
    items: WorkCenter[]
    truncated: boolean
    load: LoadState
    error: ResourceError | null
    requestId: string | null
  }
  current: {
    id: string | null
    item: WorkCenter | null
    load: LoadState
    error: ResourceError | null
    requestId: string | null
  }
  /** Após trocar de loja, a página do centro volta a `/recursos/centros`. */
  listRequired: boolean
  /** Aviso exibido uma única vez na página do centro criado. */
  notice: { workCenterId: string; kind: 'created' } | null
}

export const initialWorkCentersState: WorkCentersState = {
  list: {
    page: 1,
    status: null,
    items: [],
    hasNext: false,
    load: 'idle',
    error: null,
    requestId: null,
  },
  index: { items: [], truncated: false, load: 'idle', error: null, requestId: null },
  current: { id: null, item: null, load: 'idle', error: null, requestId: null },
  listRequired: false,
  notice: null,
}

const asDraft = <T>(value: T) => value as Draft<T>

/** Substitui o centro aberto e a linha da lista pelo estado devolvido pelo servidor. */
function applySaved(state: Draft<WorkCentersState>, saved: WorkCenter) {
  if (state.current.id === saved.id) state.current.item = asDraft(saved)
  const index = state.list.items.findIndex((item) => item.id === saved.id)
  if (index >= 0) state.list.items[index] = asDraft(saved)
  const indexed = state.index.items.findIndex((item) => item.id === saved.id)
  if (indexed >= 0) state.index.items[indexed] = asDraft(saved)
}

export const workCentersSlice = createSlice({
  name: 'workCenters',
  initialState: initialWorkCentersState,
  reducers: {
    workCenterListApplied(state) {
      state.listRequired = false
    },
    workCenterNoticeShown(state) {
      state.notice = null
    },
    workCenterSaved(state, action: { payload: WorkCenter }) {
      applySaved(state, action.payload)
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, (_, action) => ({
        ...initialWorkCentersState,
        listRequired: action.payload.reason === 'switch',
      }))
      .addCase(sessionEnded, () => initialWorkCentersState)
      .addCase(loadWorkCenterPage.pending, (state, action) => {
        state.list.load = 'loading'
        state.list.page = action.meta.arg.page
        state.list.status = action.meta.arg.status
        state.list.requestId = action.meta.requestId
      })
      .addCase(loadWorkCenterPage.fulfilled, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return
        state.list.load = 'ready'
        state.list.items = asDraft(action.payload)
        state.list.hasNext = hasNextPage(action.payload.length, state.list.page, RESOURCE_PAGE_SIZE)
        state.list.error = null
      })
      .addCase(loadWorkCenterPage.rejected, (state, action) => {
        if (state.list.requestId !== action.meta.requestId || action.meta.discarded) return
        state.list.load = 'failed'
        state.list.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(loadWorkCenterIndex.pending, (state, action) => {
        state.index.load = 'loading'
        state.index.requestId = action.meta.requestId
      })
      .addCase(loadWorkCenterIndex.fulfilled, (state, action) => {
        if (state.index.requestId !== action.meta.requestId) return
        state.index.load = 'ready'
        state.index.items = asDraft(action.payload.items)
        state.index.truncated = action.payload.truncated
        state.index.error = null
      })
      .addCase(loadWorkCenterIndex.rejected, (state, action) => {
        if (state.index.requestId !== action.meta.requestId || action.meta.discarded) return
        state.index.load = 'failed'
        state.index.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(loadWorkCenter.pending, (state, action) => {
        const { id } = action.meta.arg
        if (state.current.id !== id) {
          state.current.item = null
          state.current.error = null
        }
        state.current.id = id
        state.current.load = 'loading'
        state.current.requestId = action.meta.requestId
      })
      .addCase(loadWorkCenter.fulfilled, (state, action) => {
        if (state.current.requestId !== action.meta.requestId) return
        state.current.load = 'ready'
        state.current.item = asDraft(action.payload)
        state.current.error = null
      })
      .addCase(loadWorkCenter.rejected, (state, action) => {
        if (state.current.requestId !== action.meta.requestId || action.meta.discarded) return
        const error = action.payload ?? { kind: 'unexpected' }
        state.current.load = 'failed'
        state.current.error = error
        if (error.kind === 'not_found') state.current.item = null
      })
      .addCase(createWorkCenter.fulfilled, (state, action) => {
        state.notice = { workCenterId: action.payload.id, kind: 'created' }
      })
      .addCase(updateWorkCenter.fulfilled, (state, action) => applySaved(state, action.payload))
      .addCase(setWorkCenterStatus.fulfilled, (state, action) => applySaved(state, action.payload))
  },
})

export const { workCenterListApplied, workCenterNoticeShown, workCenterSaved } =
  workCentersSlice.actions
