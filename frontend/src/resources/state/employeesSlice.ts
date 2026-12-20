import { createSlice, type Draft } from '@reduxjs/toolkit'
import { hasNextPage } from '../../catalog/domain/listPagination'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadEmployeePage } from '../application/employeeThunks'
import type { Employee, ResourceStatusFilter } from '../domain/resource'
import type { ResourceError } from '../domain/resourceError'
import { RESOURCE_PAGE_SIZE } from '../domain/resourcesPagination'
import type { LoadState } from './workCentersSlice'

/**
 * data-model.md → slice `employees`: só a lista. Contém dados pessoais, preenchida apenas com
 * `resources.employees.read` e limpa na troca de loja e no fim da sessão.
 */
export interface EmployeesState {
  list: {
    page: number
    status: ResourceStatusFilter
    items: Employee[]
    hasNext: boolean
    load: LoadState
    error: ResourceError | null
    requestId: string | null
  }
}

export const initialEmployeesState: EmployeesState = {
  list: {
    page: 1,
    status: null,
    items: [],
    hasNext: false,
    load: 'idle',
    error: null,
    requestId: null,
  },
}

const asDraft = <T>(value: T) => value as Draft<T>

export const employeesSlice = createSlice({
  name: 'employees',
  initialState: initialEmployeesState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialEmployeesState)
      .addCase(sessionEnded, () => initialEmployeesState)
      .addCase(loadEmployeePage.pending, (state, action) => {
        state.list.load = 'loading'
        state.list.page = action.meta.arg.page
        state.list.status = action.meta.arg.status
        state.list.requestId = action.meta.requestId
      })
      .addCase(loadEmployeePage.fulfilled, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return
        state.list.load = 'ready'
        state.list.items = asDraft(action.payload)
        state.list.hasNext = hasNextPage(action.payload.length, state.list.page, RESOURCE_PAGE_SIZE)
        state.list.error = null
      })
      .addCase(loadEmployeePage.rejected, (state, action) => {
        if (state.list.requestId !== action.meta.requestId || action.meta.discarded) return
        state.list.load = 'failed'
        state.list.error = action.payload ?? { kind: 'unexpected' }
      })
  },
})
