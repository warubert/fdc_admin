// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeProductGateway,
  failResult,
  okResult,
  products,
} from '../application/testing/fakeProductGateway'
import { ProductsScreen } from './ProductsScreen'
import {
  READ,
  renderProducts,
  resetNavigation,
  type ProductsNavigation,
} from './testing/renderProducts'

const navigation = vi.hoisted((): ProductsNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/produtos',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation))
afterEach(cleanup)

const list = okResult(products(2))

describe('ProductsScreen — somente leitura', () => {
  it('sem escrita não oferece "Novo produto", nem na lista vazia', async () => {
    await renderProducts(<ProductsScreen />, {
      permissions: READ,
      productGateway: createFakeProductGateway({ list }),
    })
    await screen.findByRole('link', { name: 'Produto 1' })
    expect(screen.queryByRole('button', { name: 'Novo produto' })).toBeNull()
    cleanup()
    await renderProducts(<ProductsScreen />, {
      permissions: READ,
      productGateway: createFakeProductGateway({ list: okResult([]) }),
    })
    await screen.findByText(/Nenhum produto/)
    expect(screen.queryByRole('button', { name: 'Novo produto' })).toBeNull()
  })

  it('403 ao criar avisa, mantém os dados e recarrega as permissões', async () => {
    const productGateway = createFakeProductGateway({ list, create: failResult('forbidden') })
    const { user, gateway } = await renderProducts(<ProductsScreen />, { productGateway })
    await screen.findByRole('link', { name: 'Produto 1' })
    const identityLoads = gateway.calls.getIdentity.length
    await user.click(screen.getByRole('button', { name: 'Novo produto' }))
    await user.type(screen.getByRole('textbox', { name: /Nome/ }), 'Boné')
    await user.click(screen.getByRole('button', { name: 'Criar produto' }))
    expect(await screen.findByText('Você não tem permissão para esta ação.')).toBeTruthy()
    expect((screen.getByRole('textbox', { name: /Nome/ }) as HTMLInputElement).value).toBe('Boné')
    await waitFor(() => expect(gateway.calls.getIdentity.length).toBe(identityLoads + 1))
    expect(screen.getByRole('link', { name: 'Produto 1' })).toBeTruthy()
  })
})
