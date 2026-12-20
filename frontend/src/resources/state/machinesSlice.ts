import { createSlice, type Draft } from '@reduxjs/toolkit'
import { hasNextPage } from '../../catalog/domain/listPagination'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  createMachine,
  loadMachine,
  loadMachinePage,
  setMachineStatus,
  updateMachine,
} from '../application/machineThunks'
import type { ResourceStatusFilter, Machine } from '../domain/resource'
import type { ResourceError } from '../domain/resourceError'
import { RESOURCE_PAGE_SIZE } from '../domain/resourcesPagination'

import type { LoadState } from './workCentersSlice'

/** data-model.md → slice `machines` (como `workCenters`, com filtro por centro, sem índice). Dados da loja ativa, só em memória. */
export interface MachinesState {
  list: {
    page: number
    status: ResourceStatusFilter
    workCenterId: string | null
    items: Machine[]
    hasNext: boolean
    load: LoadState
    error: ResourceError | null
    requestId: string | null
  }
  current: {
    id: string | null
    item: Machine | null
    load: LoadState
    error: ResourceError | null
    requestId: string | null
  }
  /** Após trocar de loja, a página da máquina volta a `/recursos/maquinas`. */
  listRequired: boolean
  /** Aviso exibido uma única vez na página da máquina criada. */
  notice: { machineId: string; kind: 'created' } | null
}

export const initialMachinesState: MachinesState = {
  list: {
    page: 1,
    status: null,
    workCenterId: null,
    items: [],
    hasNext: false,
    load: 'idle',
    error: null,
    requestId: null,
  },
  current: { id: null, item: null, load: 'idle', error: null, requestId: null },
  listRequired: false,
  notice: null,
}

const asDraft = <T>(value: T) => value as Draft<T>

/** Substitui o centro aberto e a linha da lista pelo estado devolvido pelo servidor. */
function applySaved(state: Draft<MachinesState>, saved: Machine) {
  if (state.current.id === saved.id) state.current.item = asDraft(saved)
  const index = state.list.items.findIndex((item) => item.id === saved.id)
  if (index >= 0) state.list.items[index] = asDraft(saved)
}

export const machinesSlice = createSlice({
  name: 'machines',
  initialState: initialMachinesState,
  reducers: {
    machineListApplied(state) {
      state.listRequired = false
    },
    machineNoticeShown(state) {
      state.notice = null
    },
    machineSaved(state, action: { payload: Machine }) {
      applySaved(state, action.payload)
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, (_, action) => ({
        ...initialMachinesState,
        listRequired: action.payload.reason === 'switch',
      }))
      .addCase(sessionEnded, () => initialMachinesState)
      .addCase(loadMachinePage.pending, (state, action) => {
        state.list.load = 'loading'
        state.list.page = action.meta.arg.page
        state.list.status = action.meta.arg.status
        state.list.workCenterId = action.meta.arg.workCenterId
        state.list.requestId = action.meta.requestId
      })
      .addCase(loadMachinePage.fulfilled, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return
        state.list.load = 'ready'
        state.list.items = asDraft(action.payload)
        state.list.hasNext = hasNextPage(action.payload.length, state.list.page, RESOURCE_PAGE_SIZE)
        state.list.error = null
      })
      .addCase(loadMachinePage.rejected, (state, action) => {
        if (state.list.requestId !== action.meta.requestId || action.meta.discarded) return
        state.list.load = 'failed'
        state.list.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(loadMachine.pending, (state, action) => {
        const { id } = action.meta.arg
        if (state.current.id !== id) {
          state.current.item = null
          state.current.error = null
        }
        state.current.id = id
        state.current.load = 'loading'
        state.current.requestId = action.meta.requestId
      })
      .addCase(loadMachine.fulfilled, (state, action) => {
        if (state.current.requestId !== action.meta.requestId) return
        state.current.load = 'ready'
        state.current.item = asDraft(action.payload)
        state.current.error = null
      })
      .addCase(loadMachine.rejected, (state, action) => {
        if (state.current.requestId !== action.meta.requestId || action.meta.discarded) return
        const error = action.payload ?? { kind: 'unexpected' }
        state.current.load = 'failed'
        state.current.error = error
        if (error.kind === 'not_found') state.current.item = null
      })
      .addCase(createMachine.fulfilled, (state, action) => {
        state.notice = { machineId: action.payload.id, kind: 'created' }
      })
      .addCase(updateMachine.fulfilled, (state, action) => applySaved(state, action.payload))
      .addCase(setMachineStatus.fulfilled, (state, action) => applySaved(state, action.payload))
  },
})

export const { machineListApplied, machineNoticeShown, machineSaved } = machinesSlice.actions
