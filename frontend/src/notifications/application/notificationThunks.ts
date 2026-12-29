import { catalogThunkCreator, settle } from '../../catalog/application/catalogThunk'
import {
  NOTICE_LIST_LIMIT,
  toOrderNotices,
  UNREAD_LIMIT,
  type Notification,
  type NotificationError,
  type OrderNotice,
} from '../domain/notification'
import type { NotificationsDeps } from './ports'

const createNotificationThunk = catalogThunkCreator<NotificationsDeps, NotificationError>()

const DISCARDED: NotificationError = { kind: 'unexpected' }

/** `429`: marca até quando as leituras ficam bloqueadas (`Retry-After`). */
function stamp(error: NotificationError, now: number): NotificationError {
  return error.retryAfterSeconds === undefined
    ? error
    : { ...error, retryUntil: now + error.retryAfterSeconds * 1000 }
}

export const loadUnreadOrderNotices = createNotificationThunk<
  { count: number; pageFull: boolean },
  void
>('notifications/loadUnread', async (_, tools) => {
  const { extra, rejectWithValue, fulfillWithValue } = tools
  const outcome = await settle<Notification[], NotificationError>(tools, () =>
    extra.notificationsGateway.listNotifications(
      { unread: true, limit: UNREAD_LIMIT },
      extra.requestScope.signal(),
    ),
  )
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  const { result } = outcome
  if (!result.ok)
    return rejectWithValue(stamp(result.error, extra.clock.now()), { discarded: false })
  return fulfillWithValue({
    count: toOrderNotices(result.value).length,
    pageFull: result.value.length >= UNREAD_LIMIT,
  })
})

export const loadOrderNotices = createNotificationThunk<OrderNotice[], void>(
  'notifications/loadList',
  async (_, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle<Notification[], NotificationError>(tools, () =>
      extra.notificationsGateway.listNotifications(
        { limit: NOTICE_LIST_LIMIT },
        extra.requestScope.signal(),
      ),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    const { result } = outcome
    if (!result.ok)
      return rejectWithValue(stamp(result.error, extra.clock.now()), { discarded: false })
    return fulfillWithValue(toOrderNotices(result.value))
  },
)

/** Se falhar, o contador é relido: o servidor diz o que continua não lido. */
export const markNoticeRead = createNotificationThunk<Notification, { noticeId: string }>(
  'notifications/markRead',
  async ({ noticeId }, tools) => {
    const { extra, dispatch, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle<Notification, NotificationError>(tools, () =>
      extra.notificationsGateway.markRead(noticeId),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    const { result } = outcome
    if (!result.ok) {
      void (dispatch as (thunk: ReturnType<typeof loadUnreadOrderNotices>) => unknown)(
        loadUnreadOrderNotices(),
      )
      return rejectWithValue(result.error, { discarded: false })
    }
    return fulfillWithValue(result.value)
  },
)
