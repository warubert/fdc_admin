import { createSlice, type Draft } from '@reduxjs/toolkit'
import { hasNextPage } from '../../catalog/domain/listPagination'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  createJobFunction,
  loadJobFunctionIndex,
  loadJobFunctionPage,
  setJobFunctionStatus,
  updateJobFunction,
} from '../application/jobFunctionThunks'
import type { JobFunction, ResourceStatusFilter } from '../domain/resource'
import type { ResourceError } from '../domain/resourceError'
import { RESOURCE_PAGE_SIZE } from '../domain/resourcesPagination'
import type { LoadState } from './workCentersSlice'

/** data-model.md → slice `jobFunctions`: lista e índice (sem página própria). */
export interface JobFunctionsState {
  list: {
    page: number
    status: ResourceStatusFilter
    items: JobFunction[]
    hasNext: boolean
    load: LoadState
    error: ResourceError | null
    requestId: string | null
  }
  /** Todas as funções (qualquer estado), para o formulário de colaborador. */
  index: {
    items: JobFunction[]
    truncated: boolean
    load: LoadState
    error: ResourceError | null
    requestId: string | null
  }
}

export const initialJobFunctionsState: JobFunctionsState = {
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
}

const asDraft = <T>(value: T) => value as Draft<T>

/** Substitui a linha da lista e o item do índice pelo estado devolvido pelo servidor. */
function applySaved(state: Draft<JobFunctionsState>, saved: JobFunction) {
  for (const items of [state.list.items, state.index.items]) {
    const position = items.findIndex((item) => item.id === saved.id)
    if (position >= 0) items[position] = asDraft(saved)
  }
}

export const jobFunctionsSlice = createSlice({
  name: 'jobFunctions',
  initialState: initialJobFunctionsState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialJobFunctionsState)
      .addCase(sessionEnded, () => initialJobFunctionsState)
      .addCase(loadJobFunctionPage.pending, (state, action) => {
        state.list.load = 'loading'
        state.list.page = action.meta.arg.page
        state.list.status = action.meta.arg.status
        state.list.requestId = action.meta.requestId
      })
      .addCase(loadJobFunctionPage.fulfilled, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return
        state.list.load = 'ready'
        state.list.items = asDraft(action.payload)
        state.list.hasNext = hasNextPage(action.payload.length, state.list.page, RESOURCE_PAGE_SIZE)
        state.list.error = null
      })
      .addCase(loadJobFunctionPage.rejected, (state, action) => {
        if (state.list.requestId !== action.meta.requestId || action.meta.discarded) return
        state.list.load = 'failed'
        state.list.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(loadJobFunctionIndex.pending, (state, action) => {
        state.index.load = 'loading'
        state.index.requestId = action.meta.requestId
      })
      .addCase(loadJobFunctionIndex.fulfilled, (state, action) => {
        if (state.index.requestId !== action.meta.requestId) return
        state.index.load = 'ready'
        state.index.items = asDraft(action.payload.items)
        state.index.truncated = action.payload.truncated
        state.index.error = null
      })
      .addCase(loadJobFunctionIndex.rejected, (state, action) => {
        if (state.index.requestId !== action.meta.requestId || action.meta.discarded) return
        state.index.load = 'failed'
        state.index.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(createJobFunction.fulfilled, (state, action) => {
        // O índice só vale depois de carregado; a ordem é a do formulário (por nome).
        if (state.index.load === 'ready') state.index.items.push(asDraft(action.payload))
      })
      .addCase(updateJobFunction.fulfilled, (state, action) => applySaved(state, action.payload))
      .addCase(setJobFunctionStatus.fulfilled, (state, action) => applySaved(state, action.payload))
  },
})
