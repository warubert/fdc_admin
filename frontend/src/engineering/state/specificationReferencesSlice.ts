import { createSlice, type Draft } from '@reduxjs/toolkit'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import type { Material } from '../../materials/domain/material'
import type { Machine, WorkCenter } from '../../resources/domain/resource'
import {
  loadMachineReferences,
  loadMaterialReferences,
  loadWorkCenterReferences,
} from '../application/referenceThunks'
import type { EngineeringError } from '../domain/engineeringError'
import type { LoadState } from './specificationsSlice'

export interface ReferenceIndex<T> {
  items: T[]
  /** O teto de 1.000 foi atingido: podem existir itens não carregados. */
  truncated: boolean
  load: LoadState
  error: EngineeringError | null
  requestId: string | null
}

/** data-model.md → slice `specificationReferences` (research R7). */
export interface SpecificationReferencesState {
  materials: ReferenceIndex<Material>
  workCenters: ReferenceIndex<WorkCenter>
  machines: ReferenceIndex<Machine>
}

const emptyIndex = <T>(): ReferenceIndex<T> => ({
  items: [],
  truncated: false,
  load: 'idle',
  error: null,
  requestId: null,
})

export const initialSpecificationReferencesState: SpecificationReferencesState = {
  materials: emptyIndex(),
  workCenters: emptyIndex(),
  machines: emptyIndex(),
}

const asDraft = <T>(value: T) => value as Draft<T>

type IndexKey = keyof SpecificationReferencesState

export const specificationReferencesSlice = createSlice({
  name: 'specificationReferences',
  initialState: initialSpecificationReferencesState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialSpecificationReferencesState)
      .addCase(sessionEnded, () => initialSpecificationReferencesState)

    const wire = (
      key: IndexKey,
      thunk:
        | typeof loadMaterialReferences
        | typeof loadWorkCenterReferences
        | typeof loadMachineReferences,
    ) => {
      builder
        .addCase(thunk.pending, (state, action) => {
          state[key].load = 'loading'
          state[key].requestId = action.meta.requestId
        })
        .addCase(thunk.fulfilled, (state, action) => {
          if (state[key].requestId !== action.meta.requestId) return
          const index = state[key] as ReferenceIndex<unknown>
          index.load = 'ready'
          index.items = asDraft(action.payload.items)
          index.truncated = action.payload.truncated
          index.error = null
        })
        .addCase(thunk.rejected, (state, action) => {
          if (state[key].requestId !== action.meta.requestId || action.meta.discarded) return
          state[key].load = 'failed'
          state[key].error = action.payload ?? { kind: 'unexpected' }
        })
    }
    wire('materials', loadMaterialReferences)
    wire('workCenters', loadWorkCenterReferences)
    wire('machines', loadMachineReferences)
  },
})
