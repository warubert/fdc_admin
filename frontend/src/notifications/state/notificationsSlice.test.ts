import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadOrderNotices, loadUnreadOrderNotices } from '../application/notificationThunks'
import { initialNotificationsState, notificationsSlice } from './notificationsSlice'

const reducer = notificationsSlice.reducer

describe('notificationsSlice', () => {
  it('estado inicial', () => {
    expect(initialNotificationsState).toEqual({
      retryUntil: null,
      unread: { status: 'idle', count: 0, pageFull: false, requestId: null },
      list: { status: 'idle', items: [], error: null, requestId: null },
    })
  })

  it('ignora respostas antigas', () => {
    let state = reducer(undefined, loadUnreadOrderNotices.pending('r1'))
    state = reducer(state, loadUnreadOrderNotices.pending('r2'))
    const payload = { count: 3, pageFull: false }
    expect(reducer(state, loadUnreadOrderNotices.fulfilled(payload, 'r1'))).toEqual(state)
    expect(reducer(state, loadUnreadOrderNotices.fulfilled(payload, 'r2')).unread.count).toBe(3)
  })

  it('guarda o erro da lista', () => {
    const state = reducer(undefined, loadOrderNotices.pending('r1'))
    const failed = reducer(
      state,
      loadOrderNotices.rejected(null, 'r1', undefined, { kind: 'network' }, { discarded: false }),
    )
    expect(failed.list).toMatchObject({ status: 'failed', error: { kind: 'network' } })
  })

  it.each([
    ['troca de loja', tenantContextReset({ reason: 'switch' })],
    ['fim da sessão', sessionEnded({ reason: 'logout' })],
  ])('%s zera', (_name, action) => {
    const loaded = reducer(undefined, loadOrderNotices.pending('r1'))
    expect(reducer(loaded, action)).toEqual(initialNotificationsState)
  })
})
