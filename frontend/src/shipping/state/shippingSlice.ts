import { createSlice, isAnyOf, type Draft } from '@reduxjs/toolkit'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  connectCarrier,
  disconnectCarrier,
  loadCarrier,
  loadShippingSettings,
  saveCarrier,
  saveShippingSettings,
} from '../application/shippingThunks'
import type { Carrier } from '../domain/carrier'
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
  /** SuperFrete. Carregamento e erro ficam na tela (`useLoad`); o token nunca passa por aqui. */
  carrier: { data: Carrier | null; requestId: string | null }
}

export const initialShippingState: ShippingState = {
  settings: { status: 'idle', data: null, error: null, requestId: null },
  carrier: { data: null, requestId: null },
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
      .addCase(loadCarrier.pending, (state, action) => {
        state.carrier.requestId = action.meta.requestId
      })
      .addCase(loadCarrier.fulfilled, (state, action) => {
        if (state.carrier.requestId === action.meta.requestId) state.carrier.data = action.payload
      })
      .addCase(disconnectCarrier.fulfilled, (state) => {
        state.carrier.requestId = null
        if (!state.carrier.data) return
        state.carrier.data.status = 'disconnected'
        state.carrier.data.connectedAt = null
      })
      .addMatcher(isAnyOf(saveCarrier.fulfilled, connectCarrier.fulfilled), (state, action) => {
        state.carrier = { data: action.payload, requestId: null }
      })
  },
})
