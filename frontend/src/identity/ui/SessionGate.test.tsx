// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { useEffect } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
import { handleForbidden, login } from '../application/thunks'
import type { Identity } from '../domain/types'
import { SessionGate } from './SessionGate'

const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => window.location.pathname,
}))

beforeEach(() => {
  router.replace.mockReset()
  window.history.replaceState(null, '', '/')
})
afterEach(cleanup)

const credentials = { email: 'pessoa@example.test', password: 'senha' }
const mounts = vi.fn()

function Page() {
  useEffect(() => {
    mounts()
  }, [])
  return <p>Conteúdo da loja</p>
}

function renderGate(gateway = createFakeIdentityGateway()) {
  return renderWithStore(
    <SessionGate>
      <Page />
    </SessionGate>,
    { deps: { gateway } },
  )
}

describe('SessionGate', () => {
  it('sem sessão, mostra carregamento e redireciona ao login com o endereço atual', async () => {
    window.history.replaceState(null, '', '/produtos?pagina=2')
    renderGate()
    expect(screen.getByText('Carregando…')).toBeTruthy()
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith('/login?returnTo=%2Fprodutos%3Fpagina%3D2'),
    )
    expect(screen.queryByText('Conteúdo da loja')).toBeNull()
  })

  it('na recarga com cookie de refresh válido, restaura a sessão sem ir ao login', async () => {
    window.history.replaceState(null, '', '/produtos')
    const gateway = createFakeIdentityGateway({
      refresh: ok({ accessToken: 'renewed', expiresAt: 4_102_444_800 }),
      getIdentity: ok(buildIdentity({ activeTenantId: 'tenant-a' })),
    })
    renderGate(gateway)
    expect(screen.getByText('Carregando…')).toBeTruthy()

    expect(await screen.findByText('Conteúdo da loja')).toBeTruthy()
    expect(gateway.calls.refresh).toBe(1)
    expect(router.replace).not.toHaveBeenCalled()
  })

  it('só redireciona ao login depois de tentar restaurar a sessão', async () => {
    const gateway = createFakeIdentityGateway()
    renderGate(gateway)
    expect(router.replace).not.toHaveBeenCalled()
    await waitFor(() => expect(router.replace).toHaveBeenCalledTimes(1))
    expect(gateway.calls.refresh).toBe(1)
  })

  it('mostra carregamento na primeira carga da identidade', async () => {
    const pending = deferred<Result<Identity>>()
    const gateway = createFakeIdentityGateway({ getIdentity: () => pending.promise })
    const { store } = renderGate(gateway)
    router.replace.mockClear()
    await act(() => store.dispatch(login(credentials)))
    expect(screen.getByText('Carregando sua conta…')).toBeTruthy()
    expect(router.replace).not.toHaveBeenCalled()
  })

  it('mantém a página montada durante a recarga da identidade', async () => {
    mounts.mockReset()
    const identity = buildIdentity({ activeTenantId: 'tenant-a' })
    const gateway = createFakeIdentityGateway({ getIdentity: ok(identity) })
    const { store } = renderGate(gateway)
    await act(() => store.dispatch(login(credentials)))
    await screen.findByText('Conteúdo da loja')
    const pending = deferred<Result<Identity>>()
    gateway.respond('getIdentity', () => pending.promise)

    act(() => {
      store.dispatch(handleForbidden())
    })
    expect(store.getState().identity.refreshing).toBe(true)
    expect(screen.getByText('Conteúdo da loja')).toBeTruthy()
    await act(async () => pending.resolve(ok(identity)))

    expect(screen.getByText('Conteúdo da loja')).toBeTruthy()
    expect(mounts).toHaveBeenCalledTimes(1)
  })

  it('mostra erro com "Tentar novamente" e "Sair" quando a primeira carga falha', async () => {
    const gateway = createFakeIdentityGateway({ getIdentity: fail({ kind: 'network' }) })
    const { store, user } = renderGate(gateway)
    await act(() => store.dispatch(login(credentials)))

    await screen.findByText('Não foi possível carregar sua conta.')
    expect(screen.getByRole('button', { name: 'Sair' })).toBeTruthy()
    gateway.respond('getIdentity', ok(buildIdentity({ activeTenantId: 'tenant-a' })))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    await screen.findByText('Conteúdo da loja')
    expect(gateway.calls.getIdentity).toHaveLength(2)
  })

  it('sem lojas, mostra o aviso', async () => {
    const gateway = createFakeIdentityGateway({
      getIdentity: ok(buildIdentity({ memberships: [] })),
    })
    const { store } = renderGate(gateway)
    await act(() => store.dispatch(login(credentials)))
    await screen.findByText('Sua conta ainda não tem acesso a nenhuma loja.')
    expect(screen.getByRole('button', { name: 'Sair' })).toBeTruthy()
  })

  it('com loja única, mostra "Abrindo sua loja…" durante a seleção automática', async () => {
    const pending = deferred<Result<Identity>>()
    const gateway = createFakeIdentityGateway({
      getIdentity: ok(buildIdentity()),
      selectTenant: () => pending.promise,
    })
    const { store } = renderGate(gateway)
    await act(() => store.dispatch(login(credentials)))

    await screen.findByText('Abrindo sua loja…')
    expect(screen.queryByText('Trocando de loja…')).toBeNull()
    await act(async () => pending.resolve(ok(buildIdentity({ activeTenantId: 'tenant-a' }))))
    await screen.findByText('Conteúdo da loja')
  })

  it('com duas lojas, mostra o seletor', async () => {
    const gateway = createFakeIdentityGateway({ getIdentity: ok(twoTenantIdentity()) })
    const { store } = renderGate(gateway)
    await act(() => store.dispatch(login(credentials)))
    await screen.findByRole('heading', { name: 'Escolha uma loja' })
  })

  it('quando a seleção automática falha, mostra o seletor com o erro', async () => {
    const gateway = createFakeIdentityGateway({
      getIdentity: ok(buildIdentity()),
      selectTenant: fail({ kind: 'unavailable' }),
    })
    const { store } = renderGate(gateway)
    await act(() => store.dispatch(login(credentials)))
    await screen.findByRole('heading', { name: 'Escolha uma loja' })
    expect(screen.getByRole('alert').textContent).toBe(
      'Não foi possível abrir a loja. Tente novamente.',
    )
  })

  it('com loja ativa, renderiza a página', async () => {
    const gateway = createFakeIdentityGateway({
      getIdentity: ok(buildIdentity({ activeTenantId: 'tenant-a' })),
    })
    const { store } = renderGate(gateway)
    await act(() => store.dispatch(login(credentials)))
    await screen.findByText('Conteúdo da loja')
  })
})
