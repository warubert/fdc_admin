import { createSlice, type Draft } from '@reduxjs/toolkit'
import type { CatalogError } from '../../catalog/domain/category'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  loadMaterialAvailability,
  loadMaterialBalance,
  loadMaterialMovements,
  MOVEMENTS_PAGE_SIZE,
  recordMaterialMovement,
} from '../application/materialStockThunks'
import type {
  MaterialAvailability,
  MaterialBalance,
  MaterialMovement,
} from '../domain/materialStock'

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'failed'

export interface Loadable<T> {
  status: LoadStatus
  data: T | null
  error: CatalogError | null
  requestId: string | null
}

export interface MovementsState {
  /** Base 1. */
  page: number
  status: LoadStatus
  items: MaterialMovement[]
  hasNext: boolean
  error: CatalogError | null
  requestId: string | null
}

/** data-model.md → slice `materialStock`: dados do material aberto, só em memória. */
export interface MaterialStockState {
  materialId: string | null
  balance: Loadable<MaterialBalance>
  movements: MovementsState
  availability: Loadable<MaterialAvailability>
}

const emptyLoadable = <T>(): Loadable<T> => ({
  status: 'idle',
  data: null,
  error: null,
  requestId: null,
})

export const initialMaterialStockState: MaterialStockState = {
  materialId: null,
  balance: emptyLoadable(),
  movements: {
    page: 1,
    status: 'idle',
    items: [],
    hasNext: false,
    error: null,
    requestId: null,
  },
  availability: emptyLoadable(),
}

/** Material novo na página: os dados do anterior não valem mais. */
function adopt(state: Draft<MaterialStockState>, materialId: string) {
  if (state.materialId === materialId) return
  const next = initialMaterialStockState
  state.materialId = materialId
  state.balance = { ...next.balance }
  state.movements = { ...next.movements, items: [] }
  state.availability = { ...next.availability }
}

export const materialStockSlice = createSlice({
  name: 'materialStock',
  initialState: initialMaterialStockState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialMaterialStockState)
      .addCase(sessionEnded, () => initialMaterialStockState)
      // Saldo: o valor anterior do mesmo material fica visível enquanto recarrega ou se falhar.
      .addCase(loadMaterialBalance.pending, (state, action) => {
        adopt(state, action.meta.arg.materialId)
        state.balance.status = 'loading'
        state.balance.requestId = action.meta.requestId
      })
      .addCase(loadMaterialBalance.fulfilled, (state, action) => {
        if (state.balance.requestId !== action.meta.requestId) return
        state.balance = {
          status: 'ready',
          data: action.payload,
          error: null,
          requestId: action.meta.requestId,
        }
      })
      .addCase(loadMaterialBalance.rejected, (state, action) => {
        if (state.balance.requestId !== action.meta.requestId || action.meta.discarded) return
        state.balance.status = 'failed'
        state.balance.error = action.payload ?? { kind: 'unexpected' }
      })
      // O `balance_after` é o saldo autoritativo da mesma transação (data-model.md).
      .addCase(recordMaterialMovement.fulfilled, (state, action) => {
        if (state.materialId !== action.meta.arg.materialId) return
        state.balance = {
          status: 'ready',
          data: {
            materialId: action.payload.materialId,
            quantity: action.payload.balanceAfter,
            unit: action.payload.baseUnit,
          },
          error: null,
          requestId: action.meta.requestId,
        }
      })
      .addCase(loadMaterialMovements.pending, (state, action) => {
        adopt(state, action.meta.arg.materialId)
        state.movements = {
          page: action.meta.arg.page,
          status: 'loading',
          items: [],
          hasNext: false,
          error: null,
          requestId: action.meta.requestId,
        }
      })
      .addCase(loadMaterialMovements.fulfilled, (state, action) => {
        if (state.movements.requestId !== action.meta.requestId) return
        state.movements.status = 'ready'
        state.movements.items = action.payload
        state.movements.hasNext = action.payload.length === MOVEMENTS_PAGE_SIZE
        state.movements.error = null
      })
      .addCase(loadMaterialMovements.rejected, (state, action) => {
        if (state.movements.requestId !== action.meta.requestId || action.meta.discarded) return
        state.movements.status = 'failed'
        state.movements.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(loadMaterialAvailability.pending, (state, action) => {
        adopt(state, action.meta.arg.materialId)
        state.availability.status = 'loading'
        state.availability.requestId = action.meta.requestId
      })
      .addCase(loadMaterialAvailability.fulfilled, (state, action) => {
        if (state.availability.requestId !== action.meta.requestId) return
        state.availability = {
          status: 'ready',
          data: action.payload,
          error: null,
          requestId: action.meta.requestId,
        }
      })
      .addCase(loadMaterialAvailability.rejected, (state, action) => {
        if (state.availability.requestId !== action.meta.requestId || action.meta.discarded) return
        state.availability.status = 'failed'
        state.availability.error = action.payload ?? { kind: 'unexpected' }
      })
  },
})
