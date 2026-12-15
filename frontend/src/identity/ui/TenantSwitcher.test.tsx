// @vitest-environment jsdom
import { act, cleanup, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithStore } from '../../test/renderWithStore'
import {
  buildIdentity,
  createFakeIdentityGateway,
  deferred,
  fail,
  ok,
  twoTenantIdentity,
} from '../application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import { loadIdentity, login } from '../application/thunks'
import type { Identity } from '../domain/types'
import { AdminShell } from './AdminShell'
import { SessionGate } from './SessionGate'
import { TenantSwitcher } from './TenantSwitcher'
import { UnsavedChangesProvider } from './UnsavedChanges'
import { useUnsavedChanges } from './unsavedChangesContext'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/',
}))

afterEach(cleanup)

function DirtyForm() {
  const [dirty] = useState(true)
  useUnsavedChanges(dirty)
  return null
}

async function setup(identity: Identity, { dirty = false } = {}) {
  const gateway = createFakeIdentityGateway({ getIdentity: ok(identity) })
  gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
  const rendered = renderWithStore(
    <UnsavedChangesProvider>
      {dirty && <DirtyForm />}
      <TenantSwitcher />
    </UnsavedChangesProvider>,
    { deps: { gateway } },
  )
  await act(() => rendered.store.dispatch(loadIdentity()))
  return { ...rendered, gateway }
}

describe('TenantSwitcher', () => {
  it('com uma loja mostra só a loja atual', async () => {
    await setup(buildIdentity({ activeTenantId: 'tenant-a' }))
    expect(screen.getByText('Loja Alfa')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('com duas lojas abre a lista e troca', async () => {
    const { user, gateway, store } = await setup(twoTenantIdentity('tenant-a'))
    const toggle = screen.getByRole('button', { name: /Trocar de loja/ })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')

    await user.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    const list = screen.getByRole('list', { name: 'Lojas' })
    expect(
      within(list)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Loja AlfaProprietário', 'Loja BetaAuditor'])
    await user.click(within(list).getByRole('button', { name: /Loja Beta/ }))

    expect(gateway.calls.selectTenant.map((call) => call.tenantId)).toEqual(['tenant-b'])
    expect(store.getState().identity.identity?.activeTenantId).toBe('tenant-b')
    expect(screen.queryByRole('list', { name: 'Lojas' })).toBeNull()
  })

  it('selecionar a loja ativa não troca', async () => {
    const { user, gateway } = await setup(twoTenantIdentity('tenant-a'))
    await user.click(screen.getByRole('button', { name: /Trocar de loja/ }))
    const list = screen.getByRole('list', { name: 'Lojas' })
    const current = within(list).getByRole('button', { name: /Loja Alfa/ })
    expect(current.getAttribute('aria-current')).toBe('true')
    await user.click(current)
    expect(gateway.calls.selectTenant).toHaveLength(0)
  })

  it('confirma o descarte antes de trocar; cancelar não despacha nada', async () => {
    const { user, gateway, store } = await setup(twoTenantIdentity('tenant-a'), { dirty: true })
    const before = store.getState()
    await user.click(screen.getByRole('button', { name: /Trocar de loja/ }))
    await user.click(screen.getByRole('button', { name: /Loja Beta/ }))

    expect(screen.getByRole('dialog')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Continuar editando' }))

    expect(gateway.calls.selectTenant).toHaveLength(0)
    expect(store.getState()).toEqual(before)
  })
})

describe('overlay de troca no SessionGate', () => {
  it('bloqueia a página durante a troca quando há loja ativa anterior', async () => {
    const gateway = createFakeIdentityGateway({ getIdentity: ok(twoTenantIdentity('tenant-a')) })
    const pending = deferred<Result<Identity>>()
    gateway.respond('selectTenant', () => pending.promise)
    const { store, user } = renderWithStore(
      <SessionGate>
        <AdminShell>
          <p>Conteúdo da loja</p>
        </AdminShell>
      </SessionGate>,
      { deps: { gateway } },
    )
    await act(() => store.dispatch(login({ email: 'a@b.c', password: 'x' })))
    await screen.findByText('Conteúdo da loja')

    await user.click(screen.getByRole('button', { name: /Trocar de loja/ }))
    await user.click(screen.getByRole('button', { name: /Loja Beta/ }))

    const overlay = screen.getByText('Trocando de loja…').closest('[aria-busy]')
    expect(overlay?.getAttribute('aria-busy')).toBe('true')
    expect(screen.getByText('Conteúdo da loja').closest('[inert]')).not.toBeNull()

    await act(async () => pending.resolve(ok(twoTenantIdentity('tenant-b'))))
    expect(screen.queryByText('Trocando de loja…')).toBeNull()
    expect(screen.getByText('Conteúdo da loja').closest('[inert]')).toBeNull()
    expect(screen.getAllByText('Loja Beta').length).toBeGreaterThan(0)
  })
})

function Draft() {
  const [value, setValue] = useState('')
  return (
    <label>
      Rascunho
      <input value={value} onChange={(event) => setValue(event.target.value)} />
    </label>
  )
}

async function signedInGate(gateway: ReturnType<typeof createFakeIdentityGateway>) {
  const rendered = renderWithStore(
    <SessionGate>
      <AdminShell>
        <Draft />
      </AdminShell>
    </SessionGate>,
    { deps: { gateway } },
  )
  await act(() => rendered.store.dispatch(login({ email: 'a@b.c', password: 'x' })))
  await screen.findByLabelText('Rascunho')
  return rendered
}

describe('troca recusada pelo servidor', () => {
  it('não volta à loja anterior e mostra a recusa no seletor', async () => {
    const gateway = createFakeIdentityGateway({ getIdentity: ok(twoTenantIdentity('tenant-a')) })
    gateway.respond('selectTenant', fail({ kind: 'forbidden' }))
    const { user } = await signedInGate(gateway)

    await user.click(screen.getByRole('button', { name: /Trocar de loja/ }))
    await user.click(screen.getByRole('button', { name: /Loja Beta/ }))

    await screen.findByRole('heading', { name: 'Escolha uma loja' })
    expect(screen.getByRole('alert').textContent).toBe('Você não tem acesso a esta loja.')
    expect(screen.queryByLabelText('Rascunho')).toBeNull()
  })
})

describe('troca recusada que deixa uma única loja', () => {
  it('mostra o seletor com a recusa, sem ficar em "Abrindo sua loja…"', async () => {
    const gateway = createFakeIdentityGateway({ getIdentity: ok(twoTenantIdentity('tenant-a')) })
    gateway.respond('selectTenant', fail({ kind: 'forbidden' }))
    const { user } = await signedInGate(gateway)
    // Após o 403, o servidor mantém Alfa ativa e Beta deixa de aparecer nas memberships.
    gateway.respond('getIdentity', ok(buildIdentity({ activeTenantId: 'tenant-a' })))

    await user.click(screen.getByRole('button', { name: /Trocar de loja/ }))
    await user.click(screen.getByRole('button', { name: /Loja Beta/ }))

    await screen.findByRole('heading', { name: 'Escolha uma loja' })
    expect(screen.queryByText('Abrindo sua loja…')).toBeNull()
    expect(screen.getByRole('alert').textContent).toBe('Você não tem acesso a esta loja.')
    expect(screen.getByRole('button', { name: 'Sair' })).toBeTruthy()
    expect(gateway.calls.selectTenant).toHaveLength(1)
  })
})

describe('estado local da página na troca de loja', () => {
  it('é descartado quando a nova loja é confirmada', async () => {
    const gateway = createFakeIdentityGateway({ getIdentity: ok(twoTenantIdentity('tenant-a')) })
    gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    const { user } = await signedInGate(gateway)

    await user.type(screen.getByLabelText('Rascunho'), 'texto da loja Alfa')
    await user.click(screen.getByRole('button', { name: /Trocar de loja/ }))
    await user.click(screen.getByRole('button', { name: /Loja Beta/ }))

    await screen.findByText('Auditor')
    expect(screen.getByLabelText('Rascunho')).toHaveProperty('value', '')
  })

  it('é mantido durante a troca até a confirmação', async () => {
    const gateway = createFakeIdentityGateway({ getIdentity: ok(twoTenantIdentity('tenant-a')) })
    const pending = deferred<Result<Identity>>()
    gateway.respond('selectTenant', () => pending.promise)
    const { user } = await signedInGate(gateway)

    await user.type(screen.getByLabelText('Rascunho'), 'texto')
    await user.click(screen.getByRole('button', { name: /Trocar de loja/ }))
    await user.click(screen.getByRole('button', { name: /Loja Beta/ }))

    expect(screen.getByText('Trocando de loja…')).toBeTruthy()
    expect(screen.getByLabelText('Rascunho')).toHaveProperty('value', 'texto')
    await act(async () => pending.resolve(ok(twoTenantIdentity('tenant-b'))))
  })
})
