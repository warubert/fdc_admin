import { describe, expect, it } from 'vitest'
import { buildIdentity, membership } from '../../identity/application/testing/fakeIdentityGateway'
import type { IdentityRootState } from '../../identity/state/types'
import {
  selectCanReadNotifications,
  selectNoticeList,
  selectUnreadBadge,
  type NotificationsRootState,
} from './notificationsSelectors'
import { initialNotificationsState } from './notificationsSlice'

function state(permissions: string[], count = 0): NotificationsRootState {
  const identity = buildIdentity({
    activeTenantId: 'tenant-a',
    memberships: [membership({ permissions })],
  })
  return {
    identity: { identity } as IdentityRootState['identity'],
    notifications: {
      ...initialNotificationsState,
      unread: { ...initialNotificationsState.unread, count },
    },
  } as NotificationsRootState
}

describe('selectors dos avisos', () => {
  it('permissão, contador e lista', () => {
    expect(selectCanReadNotifications(state(['notifications.read']))).toBe(true)
    expect(selectCanReadNotifications(state([]))).toBe(false)
    expect(selectUnreadBadge(state([], 120))).toBe('99+')
    expect(selectUnreadBadge(state([]))).toBe('')
    expect(selectNoticeList(state([])).items).toEqual([])
  })
})
