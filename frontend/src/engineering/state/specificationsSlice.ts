import { createSlice, isAnyOf, type Draft } from '@reduxjs/toolkit'
import { hasNextPage } from '../../catalog/domain/listPagination'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  approveVersion,
  createVersion,
  deleteDraft,
  loadCurrentVersion,
  loadVersion,
  loadVersionPage,
  obsoleteVersion,
  replaceSpecificationContent,
} from '../application/specificationThunks'
import type { EngineeringError } from '../domain/engineeringError'
import type { SpecificationVersion, SpecificationVersionSummary } from '../domain/specification'
import { SPECIFICATION_PAGE_SIZE } from '../domain/specificationPagination'

export type LoadState = 'idle' | 'loading' | 'ready' | 'failed'

/** data-model.md → slice `specifications`. Dados da loja ativa, só em memória. */
export interface SpecificationsState {
  list: {
    variantId: string | null
    page: number
    items: SpecificationVersionSummary[]
    hasNext: boolean
    status: LoadState
    error: EngineeringError | null
    requestId: string | null
  }
  /** `version`: `undefined` = não carregada; `null` = a variante não tem vigente. */
  current: {
    variantId: string | null
    version: SpecificationVersion | null | undefined
    status: LoadState
    error: EngineeringError | null
    requestId: string | null
  }
  version: {
    id: string | null
    value: SpecificationVersion | null
    status: LoadState
    error: EngineeringError | null
    requestId: string | null
  }
  /** Há uma escrita em andamento (criar, salvar, aprovar, obsoletar ou excluir). */
  writing: boolean
  /** Aviso exibido uma única vez na página seguinte (versão criada ou rascunho excluído). */
  notice: 'created' | 'draft_deleted' | null
}

export const initialSpecificationsState: SpecificationsState = {
  list: {
    variantId: null,
    page: 1,
    items: [],
    hasNext: false,
    status: 'idle',
    error: null,
    requestId: null,
  },
  current: { variantId: null, version: undefined, status: 'idle', error: null, requestId: null },
  version: { id: null, value: null, status: 'idle', error: null, requestId: null },
  writing: false,
  notice: null,
}

const asDraft = <T>(value: T) => value as Draft<T>

/** Depois de uma escrita, lista e vigente já não valem e voltam a ser consultadas. */
function markStale(state: Draft<SpecificationsState>) {
  state.list.status = 'idle'
  state.current.status = 'idle'
}

function applySaved(state: Draft<SpecificationsState>, saved: SpecificationVersion) {
  if (state.version.id === saved.id) {
    state.version.value = asDraft(saved)
    state.version.status = 'ready'
    state.version.error = null
  }
  markStale(state)
}

/** Aprovar torna a versão a vigente da variante (a recarga só confirma). */
function applyApproved(state: Draft<SpecificationsState>, saved: SpecificationVersion) {
  applySaved(state, saved)
  state.current.variantId = saved.variantId
  state.current.version = asDraft(saved)
  state.current.status = 'ready'
  state.current.error = null
}

/** Tornar obsoleta a vigente deixa a variante sem vigente. */
function applyObsoleted(state: Draft<SpecificationsState>, saved: SpecificationVersion) {
  applySaved(state, saved)
  if (state.current.version?.id === saved.id) {
    state.current.version = null
    state.current.status = 'ready'
  }
}

export const specificationsSlice = createSlice({
  name: 'specifications',
  initialState: initialSpecificationsState,
  reducers: {
    specificationNoticeShown(state) {
      state.notice = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialSpecificationsState)
      .addCase(sessionEnded, () => initialSpecificationsState)
      .addCase(loadVersionPage.pending, (state, action) => {
        const { variantId, page } = action.meta.arg
        if (state.list.variantId !== variantId) {
          state.list.items = []
          state.list.hasNext = false
          state.list.error = null
        }
        state.list.variantId = variantId
        state.list.page = page
        state.list.status = 'loading'
        state.list.requestId = action.meta.requestId
      })
      .addCase(loadVersionPage.fulfilled, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return
        state.list.status = 'ready'
        state.list.items = asDraft(action.payload)
        state.list.hasNext = hasNextPage(
          action.payload.length,
          state.list.page,
          SPECIFICATION_PAGE_SIZE,
        )
        state.list.error = null
      })
      .addCase(loadVersionPage.rejected, (state, action) => {
        if (state.list.requestId !== action.meta.requestId || action.meta.discarded) return
        state.list.status = 'failed'
        state.list.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(loadCurrentVersion.pending, (state, action) => {
        const { variantId } = action.meta.arg
        if (state.current.variantId !== variantId) {
          state.current.version = undefined
          state.current.error = null
        }
        state.current.variantId = variantId
        state.current.status = 'loading'
        state.current.requestId = action.meta.requestId
      })
      .addCase(loadCurrentVersion.fulfilled, (state, action) => {
        if (state.current.requestId !== action.meta.requestId) return
        state.current.status = 'ready'
        state.current.version = asDraft(action.payload)
        state.current.error = null
      })
      .addCase(loadCurrentVersion.rejected, (state, action) => {
        if (state.current.requestId !== action.meta.requestId || action.meta.discarded) return
        state.current.status = 'failed'
        state.current.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(loadVersion.pending, (state, action) => {
        const { id } = action.meta.arg
        if (state.version.id !== id) {
          state.version.value = null
          state.version.error = null
        }
        state.version.id = id
        state.version.status = 'loading'
        state.version.requestId = action.meta.requestId
      })
      .addCase(loadVersion.fulfilled, (state, action) => {
        if (state.version.requestId !== action.meta.requestId) return
        state.version.status = 'ready'
        state.version.value = asDraft(action.payload)
        state.version.error = null
      })
      .addCase(loadVersion.rejected, (state, action) => {
        if (state.version.requestId !== action.meta.requestId || action.meta.discarded) return
        const error = action.payload ?? { kind: 'unexpected' }
        state.version.status = 'failed'
        state.version.error = error
        if (error.kind === 'not_found') state.version.value = null
      })
      .addCase(createVersion.fulfilled, (state, action) => {
        state.version.id = action.payload.id
        state.version.value = asDraft(action.payload)
        state.version.status = 'ready'
        state.version.error = null
        state.version.requestId = null
        state.notice = 'created'
        markStale(state)
      })
      .addCase(deleteDraft.fulfilled, (state, action) => {
        if (state.version.id === action.meta.arg.id) {
          state.version = asDraft(initialSpecificationsState.version)
        }
        state.notice = 'draft_deleted'
        markStale(state)
      })

    builder
      .addCase(replaceSpecificationContent.fulfilled, (state, action) =>
        applySaved(state, action.payload),
      )
      .addCase(approveVersion.fulfilled, (state, action) => applyApproved(state, action.payload))
      .addCase(obsoleteVersion.fulfilled, (state, action) => applyObsoleted(state, action.payload))
    const writes = [
      createVersion,
      replaceSpecificationContent,
      deleteDraft,
      approveVersion,
      obsoleteVersion,
    ]
    builder
      .addMatcher(isAnyOf(...writes.map((thunk) => thunk.pending)), (state) => {
        state.writing = true
      })
      .addMatcher(
        isAnyOf(...writes.flatMap((thunk) => [thunk.fulfilled, thunk.rejected])),
        (state) => {
          state.writing = false
        },
      )
  },
})

export const { specificationNoticeShown } = specificationsSlice.actions
