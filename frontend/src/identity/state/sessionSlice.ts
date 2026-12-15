import { createSlice } from '@reduxjs/toolkit'
import { login, logout, restoreSession } from '../application/thunks'
import { sessionEnded, sessionRenewed } from './events'
import type { SessionState } from './types'

const initialState: SessionState = {
  status: 'anonymous',
  expiresAt: null,
  endReason: null,
  loginError: null,
  rateLimitedUntil: null,
  restore: 'pending',
}

export const sessionSlice = createSlice({
  name: 'session',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(login.pending, (state) => {
        state.status = 'authenticating'
        state.loginError = null
        state.endReason = null
      })
      .addCase(login.fulfilled, (state, action) => {
        state.status = 'authenticated'
        state.expiresAt = action.payload.expiresAt
        state.loginError = null
        state.rateLimitedUntil = null
        state.restore = 'done'
      })
      .addCase(login.rejected, (state, action) => {
        const error = action.payload ?? { kind: 'unexpected' }
        state.status = 'anonymous'
        state.loginError = error
        state.rateLimitedUntil =
          error.kind === 'rate_limited' && action.meta.rejectedAt !== undefined
            ? action.meta.rejectedAt + error.retryAfterSeconds * 1000
            : null
      })
      .addCase(logout.pending, (state) => {
        state.status = 'ending'
      })
      .addCase(restoreSession.pending, (state) => {
        state.restore = 'running'
      })
      .addCase(restoreSession.fulfilled, (state, action) => {
        state.status = 'authenticated'
        state.expiresAt = action.payload.expiresAt
        state.restore = 'done'
      })
      .addCase(restoreSession.rejected, (state) => {
        state.restore = 'done'
      })
    builder.addCase(sessionRenewed, (state, action) => {
      if (state.status === 'authenticated') state.expiresAt = action.payload.expiresAt
    })
    // Encerrada a sessão, o cookie já foi limpo ou revogado: não há o que restaurar.
    builder.addCase(sessionEnded, (_state, action) => ({
      ...initialState,
      endReason: action.payload.reason,
      restore: 'done' as const,
    }))
  },
})
