import { createSelector } from '@reduxjs/toolkit'
import { hasPermission } from '../../identity/domain/identity'
import { selectActiveMembership } from '../../identity/state/selectors'
import type { IdentityRootState } from '../../identity/state/types'
import { unreadBadge } from '../domain/notification'
import type { NotificationsState } from './notificationsSlice'

export interface NotificationsRootState extends IdentityRootState {
  notifications: NotificationsState
}

/** Orienta a interface; a decisão final é do backend. */
export const selectCanReadNotifications = createSelector([selectActiveMembership], (membership) =>
  membership ? hasPermission(membership, 'notifications.read') : false,
)

export const selectUnreadBadge = (state: NotificationsRootState) =>
  unreadBadge(state.notifications.unread.count, state.notifications.unread.pageFull)

export const selectNoticeList = (state: NotificationsRootState) => state.notifications.list

export const selectNoticeRetryUntil = (state: NotificationsRootState) =>
  state.notifications.retryUntil
