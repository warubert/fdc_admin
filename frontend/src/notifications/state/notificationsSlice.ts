import { createSlice, type Draft } from '@reduxjs/toolkit'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  loadOrderNotices,
  loadUnreadOrderNotices,
  markNoticeRead,
} from '../application/notificationThunks'
import type { NotificationError, OrderNotice } from '../domain/notification'

type LoadStatus = 'idle' | 'loading' | 'ready' | 'failed'

/** data-model.md → slice `notifications`. Avisos da loja ativa, só em memória. */
export interface NotificationsState {
  /** Fim da espera pedida pelo último `429` de uma leitura. */
  retryUntil: number | null
  unread: { status: LoadStatus; count: number; pageFull: boolean; requestId: string | null }
  list: {
    status: LoadStatus
    items: OrderNotice[]
    error: NotificationError | null
    requestId: string | null
  }
}

export const initialNotificationsState: NotificationsState = {
  retryUntil: null,
  unread: { status: 'idle', count: 0, pageFull: false, requestId: null },
  list: { status: 'idle', items: [], error: null, requestId: null },
}

export const notificationsSlice = createSlice({
  name: 'notifications',
  initialState: initialNotificationsState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialNotificationsState)
      .addCase(sessionEnded, () => initialNotificationsState)
      .addCase(loadUnreadOrderNotices.pending, (state, action) => {
        state.unread.status = 'loading'
        state.unread.requestId = action.meta.requestId
      })
      .addCase(loadUnreadOrderNotices.fulfilled, (state, action) => {
        if (state.unread.requestId !== action.meta.requestId) return
        state.unread = { ...state.unread, ...action.payload, status: 'ready' }
      })
      .addCase(loadUnreadOrderNotices.rejected, (state, action) => {
        if (state.unread.requestId !== action.meta.requestId || action.meta.discarded) return
        state.unread.status = 'failed'
        state.retryUntil = action.payload?.retryUntil ?? state.retryUntil
      })
      .addCase(loadOrderNotices.pending, (state, action) => {
        state.list.status = 'loading'
        state.list.error = null
        state.list.requestId = action.meta.requestId
      })
      .addCase(loadOrderNotices.fulfilled, (state, action) => {
        if (state.list.requestId !== action.meta.requestId) return
        state.list.status = 'ready'
        state.list.items = action.payload as Draft<OrderNotice>[]
      })
      .addCase(loadOrderNotices.rejected, (state, action) => {
        if (state.list.requestId !== action.meta.requestId || action.meta.discarded) return
        state.list.status = 'failed'
        state.retryUntil = action.payload?.retryUntil ?? state.retryUntil
        state.list.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(markNoticeRead.fulfilled, (state, action) => {
        const item = state.list.items.find((notice) => notice.id === action.payload.id)
        // Só um aviso que estava não lido diminui o contador.
        if (!item || item.readAt !== null) return
        item.readAt = action.payload.readAt
        state.unread.count = Math.max(0, state.unread.count - 1)
      })
  },
})
