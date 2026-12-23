// @vitest-environment jsdom
import { act, cleanup, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithStore } from '../../test/renderWithStore'
import {
  buildIdentity,
  createFakeIdentityGateway,
  deferred,
  membership,
  ok,
} from '../application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import { handleForbidden, loadIdentity } from '../application/thunks'
import type { Identity } from '../domain/types'
import { AdminShell } from './AdminShell'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/',
}))

afterEach(cleanup)

const identity = buildIdentity({
  activeTenantId: 'tenant-a',
  memberships: [membership({ role: 'catalog_manager', isOwner: false })],
})

async function setup(current: Identity = identity) {
  const gateway = createFakeIdentityGateway({ getIdentity: ok(current) })
  const rendered = renderWithStore(
    <AdminShell>
      <p>Página</p>
    </AdminShell>,
    { deps: { gateway } },
  )
  await act(() => rendered.store.dispatch(loadIdentity()))
  return { ...rendered, gateway }
}

describe('AdminShell', () => {
  it('exibe e-mail, loja, papel e a página', async () => {
    await setup()
    expect(screen.getByText('pessoa@example.test')).toBeTruthy()
    expect(screen.getAllByText('Loja Alfa').length).toBeGreaterThan(0)
    expect(screen.getByText('Gestor de catálogo')).toBeTruthy()
    expect(screen.getByText('Página')).toBeTruthy()
  })

  it('deriva a navegação das áreas permitidas', async () => {
    await setup()
    const nav = screen.getByRole('navigation', { name: 'Navegação principal' })
    expect(Array.from(nav.querySelectorAll('a')).map((link) => link.textContent)).toEqual([
      'Visão geral',
    ])
  })

  it('a área "Custos" tem ícone próprio e leva a /custos', async () => {
    await setup(
      buildIdentity({
        activeTenantId: 'tenant-a',
        memberships: [membership({ permissions: ['costing.read'] })],
      }),
    )
    const nav = screen.getByRole('navigation', { name: 'Navegação principal' })
    const link = within(nav).getByRole('link', { name: 'Custos' })
    expect(link.getAttribute('href')).toBe('/custos')
    expect(link.querySelector('svg.lucide-coins')).not.toBeNull()
    const overview = within(nav).getByRole('link', { name: 'Visão geral' })
    expect(overview.querySelector('svg.lucide-coins')).toBeNull()
  })

  it('a área "Produção" tem ícone próprio e leva a /producao', async () => {
    await setup(
      buildIdentity({
        activeTenantId: 'tenant-a',
        memberships: [membership({ permissions: ['production.read'] })],
      }),
    )
    const nav = screen.getByRole('navigation', { name: 'Navegação principal' })
    const link = within(nav).getByRole('link', { name: 'Produção' })
    expect(link.getAttribute('href')).toBe('/producao')
    expect(link.querySelector('svg.lucide-factory')).not.toBeNull()
    const overview = within(nav).getByRole('link', { name: 'Visão geral' })
    expect(overview.querySelector('svg.lucide-factory')).toBeNull()
  })

  it('mostra um indicador discreto só durante a recarga da identidade', async () => {
    const { store, gateway } = await setup()
    const status = screen.getByTestId('identity-refresh')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.textContent).toBe('')

    const pending = deferred<Result<Identity>>()
    gateway.respond('getIdentity', () => pending.promise)
    act(() => {
      store.dispatch(handleForbidden())
    })
    expect(status.textContent).toBe('Atualizando permissões…')

    await act(async () => pending.resolve(ok(identity)))
    expect(status.textContent).toBe('')
  })
})
