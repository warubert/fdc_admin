import { createAuthorizedClient } from '../../api/client'
import type { components, paths as NotificationsPaths } from '../../api/generated/notifications'
import { COMMON_ERRORS, isRecord, type StatusMap } from '../../catalog/infrastructure/catalogHttp'
import type { CredentialStore } from '../../identity/application/ports'
import { parseRetryAfter } from '../../identity/domain/rateLimit'
import type { NotificationsGateway, Result } from '../application/ports'
import { EVENT_TYPES, RESOURCE_TYPES, type Notification } from '../domain/notification'

export interface HttpNotificationsGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

type Dto = components['schemas']['Notification']

const LIST = '/api/v1/admin/notifications'
const READ = '/api/v1/admin/notifications/{notification_id}/read'

const LIST_ERRORS: StatusMap = { ...COMMON_ERRORS, 422: 'validation' }
// `400` e `404`: o aviso não está mais acessível.
const READ_ERRORS: StatusMap = { ...COMMON_ERRORS, 400: 'not_found', 404: 'not_found' }

const unexpected = { ok: false, error: { kind: 'unexpected' } } as const

const isInstant = (value: unknown) => typeof value === 'string' && !Number.isNaN(Date.parse(value))

const isDto = (value: unknown): value is Dto =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  (EVENT_TYPES as readonly unknown[]).includes(value.event_type) &&
  (RESOURCE_TYPES as readonly unknown[]).includes(value.resource_type) &&
  typeof value.resource_id === 'string' &&
  typeof value.body === 'string' &&
  (value.read_at === null || isInstant(value.read_at)) &&
  isInstant(value.created_at)

const toNotification = (dto: Dto): Notification => ({
  id: dto.id,
  eventType: dto.event_type,
  resourceType: dto.resource_type,
  resourceId: dto.resource_id,
  body: dto.body,
  createdAt: dto.created_at,
  readAt: dto.read_at,
})

async function attempt<T>(run: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await run()
  } catch (error) {
    // Falha de transporte do fetch é TypeError; cancelamento é descartado pelo thunk.
    return { ok: false, error: { kind: error instanceof TypeError ? 'network' : 'unexpected' } }
  }
}

function failureFrom(response: Response, map: StatusMap): Result<never> {
  // `429` não está no contrato; a constituição exige respeitar `Retry-After`.
  if (response.status === 429)
    return {
      ok: false,
      error: {
        kind: 'unavailable',
        retryAfterSeconds: parseRetryAfter(response.headers.get('Retry-After')),
      },
    }
  return { ok: false, error: { kind: map[response.status] ?? 'unexpected' } }
}

export function createHttpNotificationsGateway(
  options: HttpNotificationsGatewayOptions,
): NotificationsGateway {
  const client = createAuthorizedClient<NotificationsPaths>(options)

  return {
    listNotifications: (query, signal) =>
      attempt(async (): Promise<Result<Notification[]>> => {
        const { data, response } = await client.GET(LIST, { params: { query }, signal })
        if (response.status !== 200) return failureFrom(response, LIST_ERRORS)
        const body: unknown = data
        if (!Array.isArray(body) || !body.every(isDto)) return unexpected
        return { ok: true, value: body.map(toNotification) }
      }),

    markRead: (notificationId) =>
      attempt(async (): Promise<Result<Notification>> => {
        const { data, response } = await client.PUT(READ, {
          params: { path: { notification_id: notificationId } },
        })
        if (response.status !== 200) return failureFrom(response, READ_ERRORS)
        return isDto(data) ? { ok: true, value: toNotification(data) } : unexpected
      }),
  }
}
