// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLayoutEffect, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PanelLayout from '../../app/(painel)/layout'
import OverviewPage from '../../app/(painel)/page'
import LoginPage from '../../app/login/page'
import StoreProvider from '../../store/StoreProvider'

const TOKEN = 'journey-secret-token'
const PASSWORD = 'journey-secret-password'
const EMAIL = 'pessoa@example.test'

const nav = vi.hoisted(() => ({
  params: new URLSearchParams(),
  navigate: null as ((url: string) => void) | null,
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: (url: string) => nav.navigate?.(url), push: vi.fn() }),
  useSearchParams: () => nav.params,
  usePathname: () => window.location.pathname,
}))

const consoleMethods = ['log', 'info', 'warn', 'error', 'debug'] as const

type Tenant = { tenant_id: string; name: string; slug: string; is_owner: boolean; role: string }

/** Backend simulado no nível do `fetch`, exercitando o gateway HTTP real. */
function fakeBackend(tenants: Tenant[]) {
  let activeTenant: string | null = null
  let sessionValid = false
  const identity = () => ({
    id: '00000000-0000-0000-0000-000000000001',
    email: EMAIL,
    active_tenant_id: activeTenant,
    memberships: tenants.map((tenant) => ({ ...tenant, permissions: [] })),
  })
  const unauthorized = () =>
    Response.json({ error: { code: 'unauthorized', message: 'x' } }, { status: 401 })

  return vi.fn(async (request: Request) => {
    const path = new URL(request.url).pathname
    if (path === '/api/v1/auth/login') {
      const body = await request.json()
      if (body.password !== PASSWORD) return unauthorized()
      sessionValid = true
      return Response.json({ access_token: TOKEN, token_type: 'Bearer', expires_at: 4102444800 })
    }
    if (!sessionValid || request.headers.get('Authorization') !== `Bearer ${TOKEN}`) {
      return unauthorized()
    }
    if (path === '/api/v1/auth/logout') {
      sessionValid = false
      return new Response(null, { status: 204 })
    }
    if (path === '/api/v1/identity') return Response.json(identity())
    if (path === '/api/v1/identity/tenant') {
      activeTenant = (await request.json()).tenant_id
      return Response.json(identity())
    }
    return new Response(null, { status: 404 })
  })
}

function App() {
  const [path, setPath] = useState(() => window.location.pathname)
  // Layout effect: registra a navegação antes dos efeitos dos filhos (SessionGate).
  useLayoutEffect(() => {
    nav.navigate = (url) => {
      const target = new URL(url, window.location.origin)
      window.history.replaceState(null, '', url)
      nav.params = target.searchParams
      setPath(target.pathname)
    }
  }, [])
  return (
    <StoreProvider>
      {path === '/login' ? (
        <LoginPage />
      ) : (
        <PanelLayout>
          <OverviewPage />
        </PanelLayout>
      )}
    </StoreProvider>
  )
}

const alfa: Tenant = {
  tenant_id: 'tenant-a',
  name: 'Loja Alfa',
  slug: 'loja-alfa',
  is_owner: true,
  role: 'owner',
}
const beta: Tenant = {
  tenant_id: 'tenant-b',
  name: 'Loja Beta',
  slug: 'loja-beta',
  is_owner: false,
  role: 'auditor',
}

beforeEach(() => {
  window.history.replaceState(null, '', '/')
  nav.params = new URLSearchParams()
  localStorage.clear()
  sessionStorage.clear()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function watchConsole() {
  return consoleMethods.map((method) => vi.spyOn(console, method).mockImplementation(() => {}))
}

function expectNoLeaks(spies: ReturnType<typeof watchConsole>) {
  for (const spy of spies) {
    const logged = JSON.stringify(spy.mock.calls.map((args) => args.map(String)))
    expect(logged).not.toContain(TOKEN)
    expect(logged).not.toContain(PASSWORD)
    expect(logged).not.toMatch(/authorization/i)
  }
  expect(localStorage.length).toBe(0)
  expect(sessionStorage.length).toBe(0)
  expect(document.cookie).toBe('')
}

async function signIn(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText('E-mail'), EMAIL)
  await user.type(screen.getByLabelText('Senha'), PASSWORD)
  await user.click(screen.getByRole('button', { name: 'Entrar' }))
}

describe('jornada de identidade', () => {
  it('entra com loja única, abre a loja automaticamente e sai', async () => {
    const spies = watchConsole()
    vi.stubGlobal('fetch', fakeBackend([alfa]))
    const user = userEvent.setup()
    render(<App />)

    await waitFor(() => expect(window.location.pathname).toBe('/login'))
    expect(nav.params.get('returnTo')).toBe('/')
    await signIn(user)

    await screen.findByRole('heading', { name: 'Visão geral' })
    expect(screen.getByText(EMAIL)).toBeTruthy()
    expect(screen.getByText('Loja Alfa')).toBeTruthy()
    expect(screen.getByText('Proprietário')).toBeTruthy()
    expectNoLeaks(spies)

    await user.click(screen.getByRole('button', { name: 'Sair' }))
    await screen.findByLabelText('E-mail')
    expect(window.location.pathname).toBe('/login')
    expectNoLeaks(spies)
  })

  it('entra com duas lojas, seleciona, troca e sai', async () => {
    const spies = watchConsole()
    vi.stubGlobal('fetch', fakeBackend([alfa, beta]))
    const user = userEvent.setup()
    render(<App />)

    await signIn(user)
    await screen.findByRole('heading', { name: 'Escolha uma loja' })
    await user.click(screen.getByRole('button', { name: /Loja Beta/ }))

    await screen.findByRole('heading', { name: 'Visão geral' })
    expect(screen.getByText('Auditor')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: /Trocar de loja/ }))
    const list = screen.getByRole('list', { name: 'Lojas' })
    await user.click(within(list).getByRole('button', { name: /Loja Alfa/ }))

    await screen.findByText('Proprietário')
    expect(screen.queryByText('Trocando de loja…')).toBeNull()
    expect(screen.getByRole('button', { name: /Trocar de loja/ }).textContent).toContain(
      'Loja Alfa',
    )
    expectNoLeaks(spies)

    await user.click(screen.getByRole('button', { name: 'Sair' }))
    await screen.findByLabelText('E-mail')
    expectNoLeaks(spies)
  })
})
