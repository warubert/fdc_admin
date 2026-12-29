// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeNotificationsGateway,
  noticesOk,
  notification,
} from '../../notifications/application/testing/fakeNotificationsGateway'
import { renderWithStore } from '../../test/renderWithStore'
import {
  buildIdentity,
  createFakeIdentityGateway,
  membership,
  ok,
} from '../application/testing/fakeIdentityGateway'
import { loadIdentity } from '../application/thunks'
import { AdminShell } from './AdminShell'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/',
}))

afterEach(cleanup)

describe('AdminShell: sino de avisos', () => {
  it('aparece no cabeçalho e carrega o contador quando a loja fica pronta', async () => {
    const identity = buildIdentity({
      activeTenantId: 'tenant-a',
      memberships: [membership({ permissions: ['notifications.read'] })],
    })
    const notificationsGateway = createFakeNotificationsGateway({
      listNotifications: noticesOk([notification()]),
    })
    const { store } = renderWithStore(
      <AdminShell>
        <p>Página</p>
      </AdminShell>,
      {
        deps: {
          gateway: createFakeIdentityGateway({ getIdentity: ok(identity) }),
          notificationsGateway,
        },
      },
    )
    await act(() => store.dispatch(loadIdentity()))
    expect(screen.getByRole('banner').textContent).toContain('1 avisos não lidos')
    expect(screen.getByRole('button', { name: 'Avisos de pedidos' })).toBeTruthy()
    expect(notificationsGateway.calls.listNotifications).toEqual([{ unread: true, limit: 100 }])
  })
})
