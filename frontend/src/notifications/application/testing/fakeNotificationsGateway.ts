// Apenas para testes: gateway de avisos programável, que registra as chamadas.
import type { Notification, NotificationError } from '../../domain/notification'
import type { NotificationQuery, NotificationsGateway, Result } from '../ports'

export const notification = (overrides: Partial<Notification> = {}): Notification => ({
  id: '1ee1e5a6-3965-4005-b621-f7648572561e',
  eventType: 'sales.order_placed',
  resourceType: 'order',
  resourceId: '776c77fb-0d9f-4688-8927-602bb5f45b73',
  body: 'Order #2 was placed.',
  createdAt: '2026-12-29T13:00:00Z',
  readAt: null,
  ...overrides,
})

export const noticesOk = <T>(value: T): Result<T> => ({ ok: true, value })
export const noticesFail = (
  kind: NotificationError['kind'],
  extra: Omit<NotificationError, 'kind'> = {},
): Result<never> => ({ ok: false, error: { kind, ...extra } })

type Reply<A, T> = Result<T> | ((argument: A) => Result<T> | Promise<Result<T>>)

export interface FakeNotificationsResults {
  listNotifications: Reply<NotificationQuery, Notification[]>
  markRead: Reply<string, Notification>
}

export type FakeNotificationsGateway = NotificationsGateway & {
  calls: { listNotifications: NotificationQuery[]; markRead: string[] }
  respond: <K extends keyof FakeNotificationsResults>(
    operation: K,
    reply: FakeNotificationsResults[K],
  ) => void
}

export function createFakeNotificationsGateway(
  initial: Partial<FakeNotificationsResults> = {},
): FakeNotificationsGateway {
  const current: FakeNotificationsResults = {
    listNotifications: noticesOk([]),
    markRead: (id) => noticesOk(notification({ id, readAt: '2026-12-29T14:00:00Z' })),
    ...initial,
  }
  const calls: FakeNotificationsGateway['calls'] = { listNotifications: [], markRead: [] }
  const run = <A, T>(reply: Reply<A, T>, argument: A) =>
    Promise.resolve(typeof reply === 'function' ? reply(argument) : reply)

  return {
    calls,
    respond(operation, reply) {
      current[operation] = reply
    },
    listNotifications: (query) => {
      calls.listNotifications.push(query)
      return run(current.listNotifications, query)
    },
    markRead: (notificationId) => {
      calls.markRead.push(notificationId)
      return run(current.markRead, notificationId)
    },
  }
}
