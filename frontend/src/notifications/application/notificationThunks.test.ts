import { describe, expect, it } from 'vitest'
import {
  buildIdentity,
  createFakeIdentityGateway,
  deferred,
  membership,
  ok,
} from '../../identity/application/testing/fakeIdentityGateway'
import { login, selectTenant } from '../../identity/application/thunks'
import { makeStore } from '../../store/store'
import type { Notification } from '../domain/notification'
import { loadOrderNotices, loadUnreadOrderNotices, markNoticeRead } from './notificationThunks'
import type { Result } from './ports'
import {
  createFakeNotificationsGateway,
  noticesFail,
  noticesOk,
  notification,
} from './testing/fakeNotificationsGateway'

async function setup(notificationsGateway = createFakeNotificationsGateway()) {
  const identity = (activeTenantId: string) =>
    buildIdentity({
      activeTenantId,
      memberships: [
        membership({ permissions: ['notifications.read'] }),
        membership({ tenantId: 'tenant-b', name: 'Loja Beta' }),
      ],
    })
  const gateway = createFakeIdentityGateway({ getIdentity: ok(identity('tenant-a')) })
  gateway.respond('selectTenant', (tenantId) => {
    gateway.respond('getIdentity', ok(identity(tenantId)))
    return ok(identity(tenantId))
  })
  const store = makeStore({ gateway, notificationsGateway })
  await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha-de-teste' }))
  await new Promise((resolve) => setTimeout(resolve))
  return { store, notificationsGateway }
}

const other = notification({
  id: 'x',
  eventType: 'inventory.low_stock',
  resourceType: 'variant',
})

describe('thunks dos avisos', () => {
  it('contador: não lidos com limite 100, só os de pedido', async () => {
    const { store, notificationsGateway } = await setup(
      createFakeNotificationsGateway({
        listNotifications: noticesOk([notification(), other]),
      }),
    )
    await store.dispatch(loadUnreadOrderNotices())
    expect(notificationsGateway.calls.listNotifications).toEqual([{ unread: true, limit: 100 }])
    expect(store.getState().notifications.unread).toMatchObject({
      status: 'ready',
      count: 1,
      pageFull: false,
    })
  })

  it('lista: os 20 mais recentes', async () => {
    const { store, notificationsGateway } = await setup(
      createFakeNotificationsGateway({
        listNotifications: noticesOk([other, notification()]),
      }),
    )
    await store.dispatch(loadOrderNotices())
    expect(notificationsGateway.calls.listNotifications).toEqual([{ limit: 20 }])
    expect(store.getState().notifications.list.items.map((item) => item.id)).toEqual([
      notification().id,
    ])
  })

  it('marcar atualiza o aviso e decrementa sem passar de zero', async () => {
    const { store } = await setup(
      createFakeNotificationsGateway({ listNotifications: noticesOk([notification()]) }),
    )
    await store.dispatch(loadUnreadOrderNotices())
    await store.dispatch(loadOrderNotices())
    await store.dispatch(markNoticeRead({ noticeId: notification().id }))
    const state = store.getState().notifications
    expect(state.list.items[0].readAt).not.toBeNull()
    expect(state.unread.count).toBe(0)
    await store.dispatch(markNoticeRead({ noticeId: notification().id }))
    expect(store.getState().notifications.unread.count).toBe(0)
  })

  it('falha ao marcar relê o contador', async () => {
    const { store, notificationsGateway } = await setup(
      createFakeNotificationsGateway({ markRead: noticesFail('not_found') }),
    )
    await store.dispatch(markNoticeRead({ noticeId: 'a' }))
    expect(notificationsGateway.calls.listNotifications).toEqual([{ unread: true, limit: 100 }])
  })

  it('descarta a resposta depois da troca de loja', async () => {
    const pending = deferred<Result<Notification[]>>()
    const { store } = await setup(
      createFakeNotificationsGateway({ listNotifications: () => pending.promise }),
    )
    const request = store.dispatch(loadOrderNotices())
    await store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(noticesOk([notification()]))
    expect((await request).meta).toMatchObject({ discarded: true })
    expect(store.getState().notifications.list.items).toEqual([])
  })
})
