// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeIdentityGateway,
  fail,
  FAR_FUTURE,
  ok,
  RENEWED_TOKEN,
} from '../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../identity/application/thunks'
import { UnsavedChangesProvider } from '../../identity/ui/UnsavedChanges'
import { renderWithStore } from '../../test/renderWithStore'
import { CategoriesScreen } from './CategoriesScreen'
import { activeIdentity, resetNavigation } from './testing/renderCategories'

const navigation = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  usePathname: () => '/categorias',
}))

const CATEGORIES = '/api/v1/admin/catalog/categories'
const SESSION_MESSAGE = 'Não foi possível confirmar sua sessão. Envie novamente.'
const dto = { id: 'roupas', name: 'Roupas', slug: 'roupas', parent_category_id: null }
const unauthorized = () =>
  Response.json({ error: { code: 'unauthenticated', message: 'x' } }, { status: 401 })

/**
 * API de categorias no nível do `fetch` (gateway HTTP real): o token do login recebe `401`;
 * o renovado é aceito. Registra método e token de cada chamada.
 */
function stubCatalog({ listWithLoginToken = 'ok' as 'ok' | '401' } = {}) {
  const calls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const path = new URL(request.url).pathname
      const auth = request.headers.get('Authorization')
      const token = auth === `Bearer ${RENEWED_TOKEN}` ? 'renewed' : 'login'
      calls.push(`${request.method} ${token}`)
      if (path !== CATEGORIES) return new Response(null, { status: 404 })
      if (request.method === 'POST') return unauthorized()
      if (token === 'login' && listWithLoginToken === '401') return unauthorized()
      return Response.json([dto])
    }),
  )
  return calls
}

async function setup({ refresh }: { refresh: 'ok' | 'refused' }) {
  const gateway = createFakeIdentityGateway({ getIdentity: ok(activeIdentity()) })
  gateway.respond(
    'refresh',
    refresh === 'ok'
      ? ok({ accessToken: RENEWED_TOKEN, expiresAt: FAR_FUTURE })
      : fail({ kind: 'unauthorized' }),
  )
  const rendered = renderWithStore(
    <UnsavedChangesProvider>
      <CategoriesScreen />
    </UnsavedChangesProvider>,
    { deps: { gateway } },
  )
  await act(() => rendered.store.dispatch(login({ email: 'a@b.c', password: 'x' })))
  return { ...rendered, gateway }
}

async function submitNewCategory(user: Awaited<ReturnType<typeof setup>>['user']) {
  await screen.findByRole('cell', { name: 'Roupas' })
  await user.click(screen.getByRole('button', { name: 'Nova categoria' }))
  await user.type(screen.getByRole('textbox', { name: /Nome/ }), 'Camisetas')
  await user.click(screen.getByRole('button', { name: 'Criar categoria' }))
}

beforeEach(() => resetNavigation(navigation))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('CategoriesScreen — sessão', () => {
  it('401 numa mutação com renovação aceita mantém o diálogo e não repete o envio', async () => {
    const calls = stubCatalog()
    const { user, gateway } = await setup({ refresh: 'ok' })
    await submitNewCategory(user)

    expect(await screen.findByText(SESSION_MESSAGE)).toBeTruthy()
    expect((screen.getByRole('textbox', { name: /Nome/ }) as HTMLInputElement).value).toBe(
      'Camisetas',
    )
    expect(calls.filter((call) => call.startsWith('POST'))).toEqual(['POST login'])
    expect(gateway.calls.refresh).toBe(1)
  })

  it('renovação recusada encerra a sessão, limpa as categorias e não pede reenvio', async () => {
    const calls = stubCatalog()
    const { user, store } = await setup({ refresh: 'refused' })
    await submitNewCategory(user)

    await waitFor(() => expect(store.getState().session.status).toBe('anonymous'))
    expect(store.getState().categories.page.items).toEqual([])
    expect(store.getState().categories.index.items).toEqual([])
    expect(screen.queryByText(SESSION_MESSAGE)).toBeNull()
    expect(calls.filter((call) => call.startsWith('POST'))).toHaveLength(1)
  })

  it('401 numa consulta com renovação aceita repete a consulta uma vez', async () => {
    const calls = stubCatalog({ listWithLoginToken: '401' })
    const { gateway } = await setup({ refresh: 'ok' })

    expect(await screen.findByRole('cell', { name: 'Roupas' })).toBeTruthy()
    expect(gateway.calls.refresh).toBeGreaterThanOrEqual(1)
    // Página e índice: cada consulta recusada com o token do login é repetida uma vez.
    const gets = calls.filter((call) => call.startsWith('GET'))
    expect(gets.filter((call) => call === 'GET login').length).toBeLessThanOrEqual(2)
    expect(gets.filter((call) => call === 'GET renewed').length).toBe(
      gets.filter((call) => call === 'GET login').length,
    )
  })
})
