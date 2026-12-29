import type { RequestScope } from '../../identity/application/ports'
import type { Notification, NotificationError } from '../domain/notification'

export type Result<T> = { ok: true; value: T } | { ok: false; error: NotificationError }

export interface NotificationQuery {
  readonly unread?: boolean
  readonly limit: number
}

/** Porta dos avisos; nunca lança exceções para respostas HTTP ou rede. */
export interface NotificationsGateway {
  listNotifications(query: NotificationQuery, signal?: AbortSignal): Promise<Result<Notification[]>>
  /** Idempotente no servidor; mesmo assim não é repetido automaticamente. */
  markRead(notificationId: string): Promise<Result<Notification>>
}

export interface NotificationsDeps {
  notificationsGateway: NotificationsGateway
  requestScope: RequestScope
  clock: { now(): number }
}
