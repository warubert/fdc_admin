import { createSlice, type Draft } from '@reduxjs/toolkit'
import type { CatalogError } from '../../catalog/domain/category'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadTeam } from '../application/teamThunks'
import type { TeamMember } from '../domain/team'

/** data-model.md → Estado (slice `team`). Equipe da loja ativa, só em memória. */
export interface TeamState {
  list: {
    status: 'idle' | 'loading' | 'ready' | 'failed'
    items: TeamMember[]
    error: CatalogError | null
    /** Último pedido aceito; respostas de pedidos anteriores são ignoradas. */
    requestId: string | null
  }
}

export const initialTeamState: TeamState = {
  list: { status: 'idle', items: [], error: null, requestId: null },
}

export const teamSlice = createSlice({
  name: 'team',
  initialState: initialTeamState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialTeamState)
      .addCase(sessionEnded, () => initialTeamState)
      .addCase(loadTeam.pending, (state, action) => {
        state.list.status = 'loading'
        state.list.requestId = action.meta.requestId
      })
      .addCase(loadTeam.fulfilled, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return
        state.list.status = 'ready'
        state.list.items = action.payload as Draft<TeamMember>[]
        state.list.error = null
      })
      .addCase(loadTeam.rejected, (state, action) => {
        if (state.list.requestId !== action.meta.requestId || action.meta.discarded) return
        state.list.status = 'failed'
        state.list.error = action.payload ?? { kind: 'unexpected' }
      })
  },
})
