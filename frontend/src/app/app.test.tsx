// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithStore } from '../test/renderWithStore'
import {
  buildIdentity,
  createFakeIdentityGateway,
  ok,
} from '../identity/application/testing/fakeIdentityGateway'
import { login } from '../identity/application/thunks'
import LoginPage from './login/page'
import NotFound from './not-found'
import PanelHome from './(painel)/page'
import CategoriesPage from './(painel)/categorias/page'
import ProductsPage from './(painel)/produtos/page'
import ProductPage from './(painel)/produtos/[produtoId]/page'
import { loadIdentity } from '../identity/application/thunks'
import { membership } from '../identity/application/testing/fakeIdentityGateway'
import { makeStore } from '../store/store'
import { createFakeCategoryGateway } from '../catalog/application/testing/fakeCategoryGateway'
import {
  createFakeProductGateway,
  PRODUCT_ID,
} from '../catalog/application/testing/fakeProductGateway'

const navigation = vi.hoisted(() => ({
  router: { replace: vi.fn(), push: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {} as Record<string, string>,
  suspend: false,
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => {
    // Simula a pré-renderização: os parâmetros ainda não estão disponíveis.
    if (navigation.suspend) throw new Promise(() => {})
    return navigation.params
  },
  useParams: () => navigation.routeParams,
  usePathname: () => '/login',
}))

beforeEach(() => {
  navigation.router.replace.mockReset()
  navigation.params = new URLSearchParams()
  navigation.routeParams = {}
  navigation.suspend = false
})
afterEach(cleanup)

const credentials = { email: 'pessoa@example.test', password: 'senha' }
const gateway = () =>
  createFakeIdentityGateway({ getIdentity: ok(buildIdentity({ activeTenantId: 'tenant-a' })) })

describe('rota /login', () => {
  it('mostra carregamento acessível enquanto os parâmetros não estão disponíveis', () => {
    navigation.suspend = true
    renderWithStore(<LoginPage />)
    expect(screen.getByRole('status').textContent).toBe('Carregando…')
    expect(screen.queryByLabelText('E-mail')).toBeNull()
  })

  it('renderiza o formulário de login', async () => {
    renderWithStore(<LoginPage />)
    expect(await screen.findByLabelText('E-mail')).toBeTruthy()
    expect(navigation.router.replace).not.toHaveBeenCalled()
  })

  it('navega para o returnTo seguro depois de autenticar', async () => {
    navigation.params = new URLSearchParams({ returnTo: '/produtos?pagina=2' })
    const { store } = renderWithStore(<LoginPage />, { deps: { gateway: gateway() } })
    await act(() => store.dispatch(login(credentials)))
    await waitFor(() =>
      expect(navigation.router.replace).toHaveBeenCalledWith('/produtos?pagina=2'),
    )
  })

  it('ignora um returnTo externo', async () => {
    navigation.params = new URLSearchParams({ returnTo: 'https://exemplo.com' })
    const { store } = renderWithStore(<LoginPage />, { deps: { gateway: gateway() } })
    await act(() => store.dispatch(login(credentials)))
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/'))
  })
})

describe('rota / do painel', () => {
  it('renderiza a visão geral', () => {
    renderWithStore(<PanelHome />)
    expect(screen.getByRole('heading', { name: 'Visão geral' })).toBeTruthy()
  })
})

describe('rota /categorias do painel', () => {
  async function readerStore() {
    const store = makeStore({
      categoryGateway: createFakeCategoryGateway(),
      gateway: createFakeIdentityGateway({
        getIdentity: ok(
          buildIdentity({
            activeTenantId: 'tenant-a',
            memberships: [membership({ permissions: ['catalog.products.read'] })],
          }),
        ),
      }),
    })
    await store.dispatch(loadIdentity())
    return store
  }

  it('mostra carregamento acessível enquanto os parâmetros não estão disponíveis', async () => {
    navigation.suspend = true
    renderWithStore(<CategoriesPage />, { store: await readerStore() })
    expect(screen.getByRole('status').textContent).toBe('Carregando…')
    expect(screen.queryByRole('heading', { name: 'Categorias' })).toBeNull()
  })

  it('renderiza a tela de categorias com leitura do catálogo', async () => {
    renderWithStore(<CategoriesPage />, { store: await readerStore() })
    expect(await screen.findByRole('heading', { name: 'Categorias' })).toBeTruthy()
  })
})

describe('rota /produtos do painel', () => {
  async function readerStore() {
    const store = makeStore({
      productGateway: createFakeProductGateway(),
      gateway: createFakeIdentityGateway({
        getIdentity: ok(
          buildIdentity({
            activeTenantId: 'tenant-a',
            memberships: [membership({ permissions: ['catalog.products.read'] })],
          }),
        ),
      }),
    })
    await store.dispatch(loadIdentity())
    return store
  }

  it('mostra carregamento acessível enquanto os parâmetros não estão disponíveis', async () => {
    navigation.suspend = true
    renderWithStore(<ProductsPage />, { store: await readerStore() })
    expect(screen.getByRole('status').textContent).toBe('Carregando…')
    expect(screen.queryByRole('heading', { name: 'Produtos' })).toBeNull()
  })

  it('renderiza a tela de produtos com leitura do catálogo', async () => {
    renderWithStore(<ProductsPage />, { store: await readerStore() })
    expect(await screen.findByRole('heading', { name: 'Produtos' })).toBeTruthy()
  })
})

describe('rota /produtos/[produtoId] do painel', () => {
  it('renderiza a página do produto pelo id do endereço', async () => {
    navigation.routeParams = { produtoId: PRODUCT_ID }
    const productGateway = createFakeProductGateway()
    const store = makeStore({
      productGateway,
      gateway: createFakeIdentityGateway({
        getIdentity: ok(
          buildIdentity({
            activeTenantId: 'tenant-a',
            memberships: [membership({ permissions: ['catalog.products.read'] })],
          }),
        ),
      }),
    })
    await store.dispatch(loadIdentity())
    renderWithStore(<ProductPage />, { store })
    expect(await screen.findByRole('heading', { level: 1, name: 'Camiseta básica' })).toBeTruthy()
    expect(productGateway.calls.get[0].id).toBe(PRODUCT_ID)
  })
})

describe('not-found', () => {
  it('renders the not-found page with a return link', () => {
    render(<NotFound />)
    expect(screen.getByRole('heading').textContent).toBe('Página não encontrada')
    expect(screen.getByRole('link').getAttribute('href')).toBe('/')
  })
})
