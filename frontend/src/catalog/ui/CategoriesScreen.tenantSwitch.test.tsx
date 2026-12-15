// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildIdentity,
  createFakeIdentityGateway,
  deferred,
  membership,
  ok,
} from '../../identity/application/testing/fakeIdentityGateway'
import type { Result as IdentityResult } from '../../identity/application/ports'
import { login } from '../../identity/application/thunks'
import type { Identity } from '../../identity/domain/types'
import { AdminShell } from '../../identity/ui/AdminShell'
import { SessionGate } from '../../identity/ui/SessionGate'
import { UnsavedChangesProvider } from '../../identity/ui/UnsavedChanges'
import { renderWithStore } from '../../test/renderWithStore'
import type { Result } from '../application/ports'
import {
  category,
  createFakeCategoryGateway,
  okResult,
} from '../application/testing/fakeCategoryGateway'
import type { Category } from '../domain/category'
import { CategoriesScreen } from './CategoriesScreen'
import { READ_WRITE } from './testing/renderCategories'

/** Navegação simulada: `router.replace`/`push` alteram os parâmetros e notificam a tela. */
const navigation = vi.hoisted(() => {
  const listeners = new Set<() => void>()
  const state = {
    params: new URLSearchParams(),
    listeners,
    set(url: string) {
      state.params = new URL(url, 'http://localhost').searchParams
      listeners.forEach((listener) => listener())
    },
    router: {
      push: vi.fn((url: string) => state.set(url)),
      replace: vi.fn((url: string) => state.set(url)),
    },
  }
  return state
})
vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react')
  const subscribe = (listener: () => void) => {
    navigation.listeners.add(listener)
    return () => navigation.listeners.delete(listener)
  }
  return {
    useRouter: () => navigation.router,
    useSearchParams: () => useSyncExternalStore(subscribe, () => navigation.params),
    usePathname: () => '/categorias',
  }
})

beforeEach(() => {
  navigation.params = new URLSearchParams()
  navigation.router.push.mockClear()
  navigation.router.replace.mockClear()
})
afterEach(cleanup)

function twoStores(activeTenantId: string): Identity {
  return buildIdentity({
    activeTenantId,
    memberships: [
      membership({ permissions: READ_WRITE }),
      membership({
        tenantId: 'tenant-b',
        name: 'Loja Beta',
        slug: 'loja-beta',
        isOwner: false,
        role: 'auditor',
        permissions: READ_WRITE,
      }),
    ],
  })
}

const alfa1 = category('alfa-1', 'Alfa 1')
const beta1 = category('beta-1', 'Beta 1')

async function setup(list: Parameters<typeof createFakeCategoryGateway>[0] = {}) {
  const gateway = createFakeIdentityGateway({ getIdentity: ok(twoStores('tenant-a')) })
  gateway.respond('selectTenant', (tenantId) => ok(twoStores(tenantId)))
  const categoryGateway = createFakeCategoryGateway(list)
  const rendered = renderWithStore(
    <UnsavedChangesProvider>
      <SessionGate>
        <AdminShell>
          <CategoriesScreen />
        </AdminShell>
      </SessionGate>
    </UnsavedChangesProvider>,
    { deps: { gateway, categoryGateway } },
  )
  await act(() => rendered.store.dispatch(login({ email: 'a@b.c', password: 'x' })))
  await screen.findByRole('heading', { level: 1, name: 'Categorias' })
  return { ...rendered, gateway, categoryGateway }
}

async function switchToBeta(user: UserEvent) {
  await user.click(screen.getByRole('button', { name: /Trocar de loja/ }))
  await user.click(screen.getByRole('button', { name: /Loja Beta/ }))
}

describe('CategoriesScreen — troca de loja', () => {
  it('resposta atrasada da loja anterior não aparece', async () => {
    const pendingAlfa = deferred<Result<Category[]>>()
    const { user, store, categoryGateway } = await setup({ list: () => pendingAlfa.promise })
    await screen.findByText('Carregando categorias…')

    categoryGateway.respond('list', okResult([beta1]))
    await switchToBeta(user)
    expect(await screen.findByRole('cell', { name: 'Beta 1' })).toBeTruthy()

    await act(async () => pendingAlfa.resolve(okResult([alfa1])))
    expect(screen.queryByText('Alfa 1')).toBeNull()
    expect(store.getState().categories.page.items.map((item) => item.id)).toEqual(['beta-1'])
    expect(store.getState().categories.index.items.map((item) => item.id)).toEqual(['beta-1'])
  })

  it('opções de pai da loja anterior são descartadas', async () => {
    const { user, categoryGateway } = await setup({ list: okResult([alfa1]) })
    await screen.findByRole('cell', { name: 'Alfa 1' })

    categoryGateway.respond('list', okResult([beta1]))
    await switchToBeta(user)
    await screen.findByRole('cell', { name: 'Beta 1' })
    await user.click(screen.getByRole('button', { name: 'Nova categoria' }))
    const select = screen.getByRole('combobox', { name: 'Categoria pai' }) as HTMLSelectElement
    expect(Array.from(select.options).map((option) => option.textContent)).toEqual([
      'Sem categoria pai',
      'Beta 1',
    ])
  })

  it('na página 3, a troca volta à página 1 sem consultar a página 3 da nova loja', async () => {
    navigation.params = new URLSearchParams('pagina=3')
    const { user, store, categoryGateway } = await setup({ list: okResult([]) })
    await screen.findByText('Não há mais categorias.')
    const before = categoryGateway.calls.list.length

    categoryGateway.respond('list', okResult([beta1]))
    await switchToBeta(user)
    await screen.findByRole('cell', { name: 'Beta 1' })

    expect(navigation.router.replace).toHaveBeenCalledWith('/categorias')
    expect(store.getState().categories.page.firstPageRequired).toBe(false)
    expect(store.getState().categories.page.number).toBe(1)
    const offsets = categoryGateway.calls.list.slice(before).map((call) => call.offset)
    expect(offsets.every((offset) => offset === 0)).toBe(true)
  })

  it('formulário com alterações pede confirmação e, confirmado, é descartado sem envio', async () => {
    const { user, categoryGateway } = await setup({ list: okResult([alfa1]) })
    await screen.findByRole('cell', { name: 'Alfa 1' })
    await user.click(screen.getByRole('button', { name: 'Nova categoria' }))
    await user.type(screen.getByRole('textbox', { name: /Nome/ }), 'Rascunho da Alfa')

    categoryGateway.respond('list', okResult([beta1]))
    await user.click(screen.getByRole('button', { name: /Trocar de loja/ }))
    await user.click(screen.getByRole('button', { name: /Loja Beta/ }))
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Descartar alterações' }))

    await screen.findByRole('cell', { name: 'Beta 1' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByDisplayValue('Rascunho da Alfa')).toBeNull()
    expect(categoryGateway.calls.create).toHaveLength(0)
  })

  it('bloqueia as operações durante a troca', async () => {
    const { user, gateway } = await setup({ list: okResult([alfa1]) })
    await screen.findByRole('cell', { name: 'Alfa 1' })
    const pending = deferred<IdentityResult<Identity>>()
    gateway.respond('selectTenant', () => pending.promise)

    await switchToBeta(user)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Categorias' }).closest('[inert]'),
    ).not.toBeNull()
    await act(async () => pending.resolve(ok(twoStores('tenant-b'))))
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { level: 1, name: 'Categorias' }).closest('[inert]'),
      ).toBeNull(),
    )
  })
})
