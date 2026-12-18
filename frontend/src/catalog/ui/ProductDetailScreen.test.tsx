// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeProductGateway,
  failResult,
  okResult,
  product,
  PRODUCT_ID,
} from '../application/testing/fakeProductGateway'
import type { Product } from '../domain/product'
import { ProductDetailScreen } from './ProductDetailScreen'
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

beforeEach(() => resetNavigation(navigation, { produtoId: PRODUCT_ID }))
afterEach(cleanup)

const render = (options: Parameters<typeof renderProducts>[1] = {}) =>
  renderProducts(<ProductDetailScreen />, options)
const GONE = 'Este produto não está disponível.'

describe('ProductDetailScreen — acesso e endereço', () => {
  it('sem leitura mostra acesso negado sem consultar', async () => {
    const productGateway = createFakeProductGateway()
    await render({ permissions: ['inventory.stock.read'], productGateway })
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(productGateway.calls.get).toHaveLength(0)
  })

  it('id que não é UUID mostra a mensagem neutra sem consultar', async () => {
    resetNavigation(navigation, { produtoId: 'nao-e-uuid' })
    const productGateway = createFakeProductGateway()
    await render({ productGateway })
    expect(await screen.findByText(GONE)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar aos produtos' }).getAttribute('href')).toBe(
      '/produtos',
    )
    expect(productGateway.calls.get).toHaveLength(0)
  })
})

describe('ProductDetailScreen — estados', () => {
  it('mostra carregamento acessível', async () => {
    const pending = deferred<Result<Product>>()
    await render({ productGateway: createFakeProductGateway({ get: () => pending.promise }) })
    expect(screen.getByRole('status').textContent).toBe('Carregando produto…')
  })

  it('404 mostra a mensagem neutra com link para a lista', async () => {
    await render({ productGateway: createFakeProductGateway({ get: failResult('not_found') }) })
    expect(await screen.findByText(GONE)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar aos produtos' })).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 1, name: 'Camiseta básica' })).toBeNull()
  })

  it('falha mostra a mensagem e "Tentar novamente" consulta de novo', async () => {
    const productGateway = createFakeProductGateway({ get: failResult('unavailable') })
    const { user } = await render({ productGateway })
    expect(
      await screen.findByText(
        'Serviço temporariamente indisponível. Tente novamente em instantes.',
      ),
    ).toBeTruthy()
    productGateway.respond('get', okResult(product()))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Camiseta básica' })).toBeTruthy()
  })

  it('pronto mostra o cabeçalho e as seções', async () => {
    const productGateway = createFakeProductGateway()
    await render({ productGateway })
    expect(await screen.findByRole('heading', { level: 1, name: 'Camiseta básica' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Variantes' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Categorias' })).toBeTruthy()
    expect(productGateway.calls.get[0].id).toBe(PRODUCT_ID)
  })
})

describe('ProductDetailScreen — edição', () => {
  it('"Produto atualizado." após salvar e recarga do produto', async () => {
    const productGateway = createFakeProductGateway()
    const { user } = await render({ productGateway })
    await user.click(await screen.findByRole('button', { name: 'Editar produto' }))
    productGateway.respond('get', okResult(product({ name: 'Camiseta lisa' })))
    const name = screen.getByRole('textbox', { name: /Nome/ })
    await user.clear(name)
    await user.type(name, 'Camiseta lisa')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Produto atualizado.'))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(await screen.findByRole('heading', { level: 1, name: 'Camiseta lisa' })).toBeTruthy()
    expect(productGateway.calls.get).toHaveLength(2)
  })

  it('404 na edição fecha o diálogo e mostra a indisponibilidade', async () => {
    const productGateway = createFakeProductGateway({ update: failResult('not_found') })
    const { user } = await render({ productGateway })
    await user.click(await screen.findByRole('button', { name: 'Editar produto' }))
    productGateway.respond('get', failResult('not_found'))
    await user.type(screen.getByRole('textbox', { name: /Nome/ }), ' X')
    await act(() => user.click(screen.getByRole('button', { name: 'Salvar alterações' })))
    expect(await screen.findByText(GONE)).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('sem escrita não oferece "Editar produto"', async () => {
    await render({ permissions: READ })
    await screen.findByRole('heading', { level: 1, name: 'Camiseta básica' })
    expect(screen.queryByRole('button', { name: 'Editar produto' })).toBeNull()
  })
})
