// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithStore } from '../../test/renderWithStore'
import {
  createFakeIdentityGateway,
  ok,
} from '../../identity/application/testing/fakeIdentityGateway'
import { sessionEnded } from '../../identity/state/events'
import LoginPage from './page'

const navigation = vi.hoisted(() => ({
  router: { replace: vi.fn(), push: vi.fn() },
  params: new URLSearchParams(),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  usePathname: () => '/login',
}))

beforeEach(() => {
  navigation.router.replace.mockReset()
  navigation.params = new URLSearchParams()
})
afterEach(cleanup)

describe('restauração da sessão na página de login', () => {
  it('mostra carregamento enquanto tenta restaurar e o formulário sem cookie válido', async () => {
    renderWithStore(<LoginPage />)
    expect(screen.getByRole('status').textContent).toBe('Verificando sua sessão…')
    expect(screen.queryByLabelText('E-mail')).toBeNull()

    expect(await screen.findByLabelText('E-mail')).toBeTruthy()
    expect(navigation.router.replace).not.toHaveBeenCalled()
  })

  it('com cookie válido, restaura a sessão e segue para o destino', async () => {
    navigation.params = new URLSearchParams({ returnTo: '/produtos' })
    const gateway = createFakeIdentityGateway({
      refresh: ok({ accessToken: 'renewed', expiresAt: 4_102_444_800 }),
    })
    renderWithStore(<LoginPage />, { deps: { gateway } })

    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/produtos'))
    expect(gateway.calls.refresh).toBe(1)
  })
})

describe('avisos da página de login', () => {
  it('não mostra aviso sem encerramento anterior', async () => {
    renderWithStore(<LoginPage />)
    await screen.findByLabelText('E-mail')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it.each(['expired', 'revoked'] as const)('avisa que a sessão terminou (%s)', (reason) => {
    const { store } = renderWithStore(<LoginPage />)
    act(() => {
      store.dispatch(sessionEnded({ reason }))
    })
    expect(screen.getByRole('status').textContent).toBe('Sua sessão terminou. Entre novamente.')
  })

  it('avisa que o logout não foi confirmado', () => {
    const { store } = renderWithStore(<LoginPage />)
    act(() => {
      store.dispatch(sessionEnded({ reason: 'logout_unconfirmed' }))
    })
    expect(screen.getByRole('status').textContent).toBe(
      'Você saiu, mas não foi possível confirmar o encerramento no servidor. A sessão pode continuar válida até expirar.',
    )
  })

  it('não mostra aviso após um logout confirmado', () => {
    const { store } = renderWithStore(<LoginPage />)
    act(() => {
      store.dispatch(sessionEnded({ reason: 'logout' }))
    })
    expect(screen.queryByRole('status')).toBeNull()
  })
})

describe('recuperação de senha na página de login', () => {
  it('oferece o link "Esqueci minha senha"', async () => {
    renderWithStore(<LoginPage />)
    await screen.findByLabelText('E-mail')
    expect(screen.getByRole('link', { name: 'Esqueci minha senha' }).getAttribute('href')).toBe(
      '/recuperar-senha',
    )
  })

  it('avisa que a senha foi redefinida', async () => {
    navigation.params = new URLSearchParams({ aviso: 'senha-redefinida' })
    renderWithStore(<LoginPage />)
    await screen.findByLabelText('E-mail')
    expect(screen.getByRole('status').textContent).toBe('Senha redefinida. Entre com a nova senha.')
  })

  it('ignora avisos desconhecidos', async () => {
    navigation.params = new URLSearchParams({ aviso: '<script>' })
    renderWithStore(<LoginPage />)
    await screen.findByLabelText('E-mail')
    expect(screen.queryByRole('status')).toBeNull()
  })
})
