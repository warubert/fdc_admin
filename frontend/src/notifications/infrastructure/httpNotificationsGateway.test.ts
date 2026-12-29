import { afterEach, describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../../identity/application/credentials'
import { createHttpNotificationsGateway } from './httpNotificationsGateway'

const ID = '1ee1e5a6-3965-4005-b621-f7648572561e'
const dto = {
  id: ID,
  event_type: 'sales.order_placed',
  resource_type: 'order',
  resource_id: '776c77fb-0d9f-4688-8927-602bb5f45b73',
  title: 'New order',
  body: 'Order #2 was placed.',
  read_at: null,
  created_at: '2026-12-29T02:38:10.714748Z',
}

function setup(status: number, body: unknown, headers: Record<string, string> = {}) {
  const requests: Request[] = []
  const credentials = createCredentialStore()
  credentials.set('token')
  const gateway = createHttpNotificationsGateway({
    baseUrl: 'http://api.test',
    credentials,
    onUnauthorized: async () => false,
    fetch: (async (request: Request) => {
      requests.push(request.clone())
      return Response.json(body, { status, headers })
    }) as unknown as typeof fetch,
  })
  return { gateway, requests }
}

const converted = {
  id: ID,
  eventType: 'sales.order_placed',
  resourceType: 'order',
  resourceId: dto.resource_id,
  body: dto.body,
  createdAt: dto.created_at,
  readAt: null,
}

afterEach(() => vi.restoreAllMocks())

describe('httpNotificationsGateway', () => {
  it('lista com unread e limit', async () => {
    const { gateway, requests } = setup(200, [dto])
    expect(await gateway.listNotifications({ unread: true, limit: 100 })).toEqual({
      ok: true,
      value: [converted],
    })
    expect(requests[0].url).toBe('http://api.test/api/v1/admin/notifications?unread=true&limit=100')
  })

  it('marca como lido', async () => {
    const { gateway, requests } = setup(200, { ...dto, read_at: '2026-12-29T03:00:00Z' })
    expect(await gateway.markRead(ID)).toEqual({
      ok: true,
      value: { ...converted, readAt: '2026-12-29T03:00:00Z' },
    })
    expect(requests[0].method).toBe('PUT')
    expect(new URL(requests[0].url).pathname).toBe(`/api/v1/admin/notifications/${ID}/read`)
  })

  it.each([
    ['evento desconhecido', [{ ...dto, event_type: 'x' }]],
    ['recurso desconhecido', [{ ...dto, resource_type: 'x' }]],
    ['data inválida', [{ ...dto, created_at: 'ontem' }]],
    ['não é lista', { items: [] }],
  ])('fora do contrato (%s) → unexpected', async (_name, body) => {
    const { gateway } = setup(200, body)
    expect(await gateway.listNotifications({ limit: 20 })).toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
  })

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [422, 'validation'],
    [503, 'unavailable'],
    [500, 'unexpected'],
  ])('lista: %i → %s', async (status, kind) => {
    const { gateway } = setup(status, {})
    expect(await gateway.listNotifications({ limit: 20 })).toEqual({
      ok: false,
      error: { kind },
    })
  })

  it.each([400, 404])('marcar: %i → not_found', async (status) => {
    const { gateway } = setup(status, {})
    expect(await gateway.markRead(ID)).toEqual({ ok: false, error: { kind: 'not_found' } })
  })

  it('429 com Retry-After', async () => {
    const { gateway } = setup(429, {}, { 'Retry-After': '12' })
    expect(await gateway.listNotifications({ limit: 20 })).toEqual({
      ok: false,
      error: { kind: 'unavailable', retryAfterSeconds: 12 },
    })
  })

  it('falha de transporte → network, sem log', async () => {
    const spy = vi.spyOn(console, 'error')
    const gateway = createHttpNotificationsGateway({
      baseUrl: 'http://api.test',
      credentials: createCredentialStore(),
      onUnauthorized: async () => false,
      fetch: (async () => {
        throw new TypeError('rede')
      }) as unknown as typeof fetch,
    })
    expect(await gateway.markRead(ID)).toEqual({ ok: false, error: { kind: 'network' } })
    expect(spy).not.toHaveBeenCalled()
  })
})
