// @vitest-environment jsdom
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import type { AnchorHTMLAttributes } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildIdentity,
  createFakeIdentityGateway,
  deferred,
  membership,
  ok,
} from '../../identity/application/testing/fakeIdentityGateway'
import { loadIdentity } from '../../identity/application/thunks'
import { UnsavedChangesProvider } from '../../identity/ui/UnsavedChanges'
import { useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { renderWithStore } from '../../test/renderWithStore'
import type { Result } from '../application/ports'
import {
  createFakeNotificationsGateway,
  noticesFail,
  noticesOk,
  notification,
} from '../application/testing/fakeNotificationsGateway'
import type { Notification } from '../domain/notification'
import { NotificationBell } from './NotificationBell'

const { push, followed } = vi.hoisted(() => ({ push: vi.fn(), followed: vi.fn() }))

vi.mock('next/navigation', () => ({ useRouter: () => ({ push, replace: vi.fn() }) }))

// O `Link` real só chama `onNavigate` com o roteador do App Router montado.
vi.mock('next/link', () => ({
  default: ({
    href,
    onNavigate,
    children,
    ...rest
  }: AnchorHTMLAttributes<HTMLAnchorElement> & {
    onNavigate?: (event: { preventDefault: () => void }) => void
  }) => (
    <a
      {...rest}
      href={href}
      onClick={(event) => {
        event.preventDefault()
        let prevented = false
        onNavigate?.({ preventDefault: () => (prevented = true) })
        if (!prevented) followed(href)
      }}
    >
      {children}
    </a>
  ),
}))

afterEach(() => {
  cleanup()
  push.mockReset()
  followed.mockReset()
})

const READ = ['notifications.read', 'sales.orders.read']
const ORDER_PATH = `/pedidos/${notification().resourceId}`
const NAME = 'Avisos de pedidos'

function Form({ dirty }: { dirty: boolean }) {
  useUnsavedChanges(dirty)
  return null
}

async function render({
  permissions = READ,
  notificationsGateway = createFakeNotificationsGateway({
    listNotifications: noticesOk([notification()]),
  }),
  dirty = false,
} = {}) {
  const identity = buildIdentity({
    activeTenantId: 'tenant-a',
    memberships: [membership({ permissions })],
  })
  const rendered = renderWithStore(
    <UnsavedChangesProvider>
      <NotificationBell />
      <Form dirty={dirty} />
    </UnsavedChangesProvider>,
    {
      deps: {
        gateway: createFakeIdentityGateway({ getIdentity: ok(identity) }),
        notificationsGateway,
      },
    },
  )
  await act(() => rendered.store.dispatch(loadIdentity()))
  return { ...rendered, notificationsGateway }
}

const bell = () => screen.getByRole('button', { name: NAME })
const panel = () => within(screen.getByRole('region', { name: NAME }))

describe('NotificationBell', () => {
  it('oculto sem notifications.read', async () => {
    const { notificationsGateway } = await render({ permissions: ['sales.orders.read'] })
    expect(screen.queryByRole('button')).toBeNull()
    expect(notificationsGateway.calls.listNotifications).toEqual([])
  })

  it('mostra o contador com texto acessível', async () => {
    await render()
    expect(await screen.findByText('1 avisos não lidos')).toBeTruthy()
    expect(bell().getAttribute('aria-expanded')).toBe('false')
  })

  it('abrir carrega a lista, com título, número e data da loja', async () => {
    const { user, notificationsGateway } = await render()
    await user.click(bell())
    expect(bell().getAttribute('aria-expanded')).toBe('true')
    const link = await panel().findByRole('link')
    expect(link.getAttribute('href')).toBe(ORDER_PATH)
    expect(link.textContent).toContain('Pedido novo')
    expect(link.textContent).toContain('nº 2')
    expect(link.textContent).toContain('29/12/2026, 10:00')
    expect(link.textContent).toContain('Não lido')
    expect(notificationsGateway.calls.listNotifications).toContainEqual({ limit: 20 })
  })

  it('carregando', async () => {
    const pending = deferred<Result<Notification[]>>()
    const { user } = await render({
      notificationsGateway: createFakeNotificationsGateway({
        listNotifications: () => pending.promise,
      }),
    })
    await user.click(bell())
    expect(panel().getByRole('status').textContent).toBe('Carregando avisos…')
  })

  it('erro com nova tentativa', async () => {
    const notificationsGateway = createFakeNotificationsGateway({
      listNotifications: noticesFail('unavailable'),
    })
    const { user } = await render({ notificationsGateway })
    await user.click(bell())
    expect((await panel().findByRole('alert')).textContent).toBe(
      'Não foi possível carregar os avisos.',
    )
    notificationsGateway.respond('listNotifications', noticesOk([]))
    await user.click(panel().getByRole('button', { name: 'Tentar de novo' }))
    expect(await panel().findByText('Nenhum aviso de pedido.')).toBeTruthy()
  })

  it('429: espera o Retry-After antes de reler', async () => {
    const notificationsGateway = createFakeNotificationsGateway({
      listNotifications: noticesFail('unavailable', { retryAfterSeconds: 1 }),
    })
    const { user } = await render({ notificationsGateway })
    await user.click(bell())
    const retry = await panel().findByRole('button', { name: 'Tentar de novo' })
    expect(retry.hasAttribute('disabled')).toBe(true)
    const reads = notificationsGateway.calls.listNotifications.length
    await user.click(bell())
    await user.click(bell())
    expect(notificationsGateway.calls.listNotifications).toHaveLength(reads)
    notificationsGateway.respond('listNotifications', noticesOk([]))
    await vi.waitFor(
      () =>
        expect(
          panel().getByRole('button', { name: 'Tentar de novo' }).hasAttribute('disabled'),
        ).toBe(false),
      { timeout: 3000 },
    )
    await user.click(panel().getByRole('button', { name: 'Tentar de novo' }))
    expect(await panel().findByText('Nenhum aviso de pedido.')).toBeTruthy()
  })

  it('clicar no aviso marca como lido, fecha e segue o link', async () => {
    const { user, notificationsGateway } = await render()
    await user.click(bell())
    await user.click(await panel().findByRole('link'))
    expect(notificationsGateway.calls.markRead).toEqual([notification().id])
    expect(followed).toHaveBeenCalledWith(ORDER_PATH)
    expect(screen.queryByRole('region', { name: NAME })).toBeNull()
    await waitFor(() => expect(screen.queryByText('1 avisos não lidos')).toBeNull())
  })

  it('sem sales.orders.read: botão que só marca como lido', async () => {
    const { user, notificationsGateway } = await render({
      permissions: ['notifications.read'],
    })
    await user.click(bell())
    await user.click(await panel().findByRole('button', { name: /Pedido novo/ }))
    expect(panel().queryByRole('link')).toBeNull()
    expect(notificationsGateway.calls.markRead).toEqual([notification().id])
    expect(followed).not.toHaveBeenCalled()
    await waitFor(() => expect(panel().queryByText('Não lido')).toBeNull())
  })

  it('Escape fecha e devolve o foco ao sino', async () => {
    const { user } = await render()
    await user.click(bell())
    const link = await panel().findByRole('link')
    link.focus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('region', { name: NAME })).toBeNull()
    expect(document.activeElement).toBe(bell())
  })

  it('com formulário sujo pede a confirmação antes de navegar', async () => {
    const { user, notificationsGateway } = await render({ dirty: true })
    await user.click(bell())
    await user.click(await panel().findByRole('link'))
    await user.click(screen.getByRole('button', { name: 'Continuar editando' }))
    expect(push).not.toHaveBeenCalled()
    expect(notificationsGateway.calls.markRead).toEqual([])
    await user.click(panel().getByRole('link'))
    await user.click(screen.getByRole('button', { name: 'Descartar alterações' }))
    await waitFor(() => expect(push).toHaveBeenCalledWith(ORDER_PATH))
    expect(notificationsGateway.calls.markRead).toEqual([notification().id])
    expect(followed).not.toHaveBeenCalled()
  })
})
