import { createSlice, type Draft } from '@reduxjs/toolkit'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadShippingSettings, saveShippingSettings } from '../application/shippingThunks'
import type { ShippingError, ShippingSettings } from '../domain/shippingSettings'

/** data-model.md → Estado (slice `shipping`). Frete da loja ativa, só em memória. */
export interface ShippingState {
  settings: {
    status: 'idle' | 'loading' | 'ready' | 'failed'
    data: ShippingSettings | null
    error: ShippingError | null
    /** Última leitura aceita; respostas de pedidos anteriores são ignoradas. */
    requestId: string | null
  }
}

export const initialShippingState: ShippingState = {
  settings: { status: 'idle', data: null, error: null, requestId: null },
}

export const shippingSlice = createSlice({
  name: 'shipping',
  initialState: initialShippingState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialShippingState)
      .addCase(sessionEnded, () => initialShippingState)
      .addCase(loadShippingSettings.pending, (state, action) => {
        state.settings.status = 'loading'
        state.settings.error = null
        state.settings.requestId = action.meta.requestId
      })
      .addCase(loadShippingSettings.fulfilled, (state, action) => {
        if (state.settings.requestId !== action.meta.requestId) return
        state.settings.status = 'ready'
        state.settings.data = action.payload as Draft<ShippingSettings>
      })
      .addCase(loadShippingSettings.rejected, (state, action) => {
        if (state.settings.requestId !== action.meta.requestId || action.meta.discarded) return
        state.settings.status = 'failed'
        state.settings.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(saveShippingSettings.fulfilled, (state, action) => {
        state.settings = {
          status: 'ready',
          data: action.payload as Draft<ShippingSettings>,
          error: null,
          requestId: null,
        }
      })
  },
})
