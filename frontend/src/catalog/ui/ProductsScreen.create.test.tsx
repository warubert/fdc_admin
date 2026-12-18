// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeProductGateway,
  failResult,
  okResult,
  product,
} from '../application/testing/fakeProductGateway'
import { ProductsScreen } from './ProductsScreen'
import { renderProducts, resetNavigation, type ProductsNavigation } from './testing/renderProducts'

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

describe('ProductsScreen — criação', () => {
  it('"Novo produto" cria e vai para a página do produto', async () => {
    const productGateway = createFakeProductGateway({ create: okResult({ id: 'novo-id' }) })
    const { user, store } = await renderProducts(<ProductsScreen />, { productGateway })
    await screen.findByText('Nenhum produto cadastrado.')
    await user.click(screen.getAllByRole('button', { name: 'Novo produto' })[0])
    await user.type(screen.getByRole('textbox', { name: /Nome/ }), 'Camiseta básica')
    await user.click(screen.getByRole('button', { name: 'Criar produto' }))
    await waitFor(() => expect(navigation.router.push).toHaveBeenCalledWith('/produtos/novo-id'))
    expect(store.getState().products.notice).toEqual({ productId: 'novo-id', kind: 'created' })
  })

  it('resultado incerto recarrega a lista e mantém os dados', async () => {
    const productGateway = createFakeProductGateway({ create: failResult('network') })
    const { user } = await renderProducts(<ProductsScreen />, { productGateway })
    await screen.findByText('Nenhum produto cadastrado.')
    const before = productGateway.calls.list.length
    productGateway.respond('list', okResult([product()]))
    await user.click(screen.getAllByRole('button', { name: 'Novo produto' })[0])
    await user.type(screen.getByRole('textbox', { name: /Nome/ }), 'Camiseta básica')
    await user.click(screen.getByRole('button', { name: 'Criar produto' }))
    expect(
      await screen.findByText(
        'Não foi possível confirmar se o produto foi salvo. Confira antes de tentar de novo.',
      ),
    ).toBeTruthy()
    await waitFor(() => expect(productGateway.calls.list.length).toBe(before + 1))
    expect((screen.getByRole('textbox', { name: /Nome/ }) as HTMLInputElement).value).toBe(
      'Camiseta básica',
    )
    expect(navigation.router.push).not.toHaveBeenCalled()
    expect(productGateway.calls.create).toHaveLength(1)
  })
})
