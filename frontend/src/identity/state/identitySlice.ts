import { createSlice, type Draft } from '@reduxjs/toolkit'
import { loadIdentity, selectTenant } from '../application/thunks'
import { sessionEnded, tenantContextReset } from './events'
import type { Identity } from '../domain/types'
import type { IdentityState } from './types'

const initialState: IdentityState = {
  status: 'idle',
  identity: null,
  error: null,
  tenantSwitch: { status: 'idle', targetTenantId: null, error: null },
  autoSelectAttempted: false,
  refreshing: false,
  tenantContextVersion: 0,
}

/** Resultado que não deve alterar o estado: cancelado, barrado por `condition` ou descartado. */
// O domínio usa arrays somente leitura; o draft do Immer os aceita como valor novo.
const asDraft = (identity: Identity) => identity as Draft<Identity>

const isIgnored = (meta: { aborted: boolean; condition: boolean; discarded?: boolean }) =>
  meta.aborted || meta.condition || meta.discarded === true

export const identitySlice = createSlice({
  name: 'identity',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadIdentity.pending, (state) => {
        if (state.identity) {
          state.refreshing = true
        } else {
          state.status = 'loading'
          state.error = null
        }
      })
      .addCase(loadIdentity.fulfilled, (state, action) => {
        state.status = 'ready'
        state.identity = asDraft(action.payload)
        state.error = null
        state.refreshing = false
      })
      .addCase(loadIdentity.rejected, (state, action) => {
        if (isIgnored(action.meta)) return
        const error = action.payload ?? { kind: 'unexpected' }
        if (state.identity) {
          state.refreshing = false
          state.error = error
        } else {
          state.status = 'failed'
          state.error = error
        }
      })
      .addCase(selectTenant.pending, (state, action) => {
        state.tenantSwitch = {
          status: 'switching',
          targetTenantId: action.meta.arg.tenantId,
          error: null,
        }
        if (action.meta.arg.auto) state.autoSelectAttempted = true
      })
      .addCase(selectTenant.fulfilled, (state, action) => {
        state.status = 'ready'
        state.identity = asDraft(action.payload)
        state.error = null
        state.tenantSwitch = { status: 'idle', targetTenantId: null, error: null }
      })
      .addCase(selectTenant.rejected, (state, action) => {
        if (isIgnored(action.meta)) return
        state.tenantSwitch.status = 'failed'
        state.tenantSwitch.error = action.payload ?? { kind: 'unexpected' }
        // Sem reaproveitar o contexto anterior: a loja precisa ser escolhida de novo.
        if (state.identity) state.identity.activeTenantId = null
      })
      .addCase(tenantContextReset, (state) => {
        state.tenantContextVersion += 1
        state.refreshing = false
      })
      .addCase(sessionEnded, (state) => ({
        ...initialState,
        tenantContextVersion: state.tenantContextVersion + 1,
      }))
  },
})
