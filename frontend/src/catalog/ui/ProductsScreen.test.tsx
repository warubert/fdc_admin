// @vitest-environment jsdom
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildIdentity,
  deferred,
  membership,
  ok,
} from '../../identity/application/testing/fakeIdentityGateway'
import { UnsavedChangesProvider } from '../../identity/ui/UnsavedChanges'
import type { Result } from '../application/ports'
import {
  createFakeProductGateway,
  failResult,
  okResult,
  paginateProducts,
  product,
  products,
} from '../application/testing/fakeProductGateway'
import type { Product } from '../domain/product'
import { ProductsScreen } from './ProductsScreen'
import {
  READ,
  READ_WRITE,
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

const render = (options: Parameters<typeof renderProducts>[1] = {}) =>
  renderProducts(<ProductsScreen />, options)

describe('ProductsScreen — acesso', () => {
  it('sem leitura do catálogo mostra acesso negado e não consulta produtos', async () => {
    const productGateway = createFakeProductGateway()
    await render({ permissions: ['inventory.stock.read'], productGateway })
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(productGateway.calls.list).toHaveLength(0)
  })
})

describe('ProductsScreen — estados', () => {
  it('mostra carregamento acessível na primeira carga', async () => {
    const pending = deferred<Result<Product[]>>()
    await render({ productGateway: createFakeProductGateway({ list: () => pending.promise }) })
    expect(screen.getByRole('heading', { name: 'Produtos' })).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('Carregando produtos…')
  })

  it('página 1 vazia sem filtro oferece "Novo produto" com escrita', async () => {
    await render()
    expect(await screen.findByText('Nenhum produto cadastrado.')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Novo produto' }).length).toBeGreaterThan(0)
  })

  it('página 1 vazia sem escrita não oferece "Novo produto"', async () => {
    await render({ permissions: READ })
    expect(await screen.findByText('Nenhum produto cadastrado.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Novo produto' })).toBeNull()
  })

  it('página 1 vazia com filtro oferece "Ver todos"', async () => {
    resetNavigation(navigation, { query: 'estado=arquivado' })
    await render()
    expect(await screen.findByText('Nenhum produto neste estado.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ver todos' }).getAttribute('href')).toBe('/produtos')
  })

  it('mostra os itens', async () => {
    await render({
      productGateway: createFakeProductGateway({ list: okResult([product({ status: 'active' })]) }),
    })
    expect(await screen.findByRole('link', { name: 'Camiseta básica' })).toBeTruthy()
    expect(within(screen.getByRole('table')).getByText('Ativo')).toBeTruthy()
  })

  it('falha mostra a mensagem e "Tentar novamente" consulta de novo', async () => {
    const productGateway = createFakeProductGateway({ list: failResult('unavailable') })
    const { user } = await render({ productGateway })
    expect(
      await screen.findByText(
        'Serviço temporariamente indisponível. Tente novamente em instantes.',
      ),
    ).toBeTruthy()
    productGateway.respond('list', okResult([product()]))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByRole('link', { name: 'Camiseta básica' })).toBeTruthy()
  })

  it('recarga com itens anteriores mantém a lista ocupada e a paginação desabilitada', async () => {
    const all = products(30)
    const productGateway = createFakeProductGateway({ list: paginateProducts(all) })
    const { rerender } = await render({ productGateway })
    await screen.findByText('Produto 1')
    const pending = deferred<Result<Product[]>>()
    productGateway.respond('list', () => pending.promise)
    navigation.params = new URLSearchParams('pagina=2')
    rerender(
      <UnsavedChangesProvider>
        <ProductsScreen />
      </UnsavedChangesProvider>,
    )
    const table = await screen.findByRole('table')
    expect(table.closest('[aria-busy="true"]')).toBeTruthy()
    expect(
      (screen.getByRole('button', { name: 'Próxima página' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    await act(async () => pending.resolve(okResult(all.slice(25))))
  })
})

describe('ProductsScreen — endereço', () => {
  it('?pagina=2&estado=ativo consulta com offset 25 e status active', async () => {
    resetNavigation(navigation, { query: 'pagina=2&estado=ativo' })
    const productGateway = createFakeProductGateway()
    await render({ productGateway })
    await waitFor(() =>
      expect(productGateway.calls.list[0]).toMatchObject({
        limit: 25,
        offset: 25,
        status: 'active',
      }),
    )
  })

  it('próxima e anterior navegam pelo endereço sem rolar, mantendo o filtro', async () => {
    resetNavigation(navigation, { query: 'pagina=2&estado=rascunho' })
    const productGateway = createFakeProductGateway({ list: paginateProducts(products(80)) })
    const { user } = await render({ productGateway })
    await screen.findByText('Produto 26')
    await user.click(screen.getByRole('button', { name: 'Próxima página' }))
    expect(navigation.router.push).toHaveBeenLastCalledWith('/produtos?pagina=3&estado=rascunho', {
      scroll: false,
    })
    await user.click(screen.getByRole('button', { name: 'Página anterior' }))
    expect(navigation.router.push).toHaveBeenLastCalledWith('/produtos?estado=rascunho', {
      scroll: false,
    })
  })

  it('mudar o filtro volta à página 1', async () => {
    resetNavigation(navigation, { query: 'pagina=3' })
    const productGateway = createFakeProductGateway({ list: paginateProducts(products(80)) })
    const { user } = await render({ productGateway })
    await screen.findByText('Produto 51')
    await user.selectOptions(screen.getByLabelText('Estado'), 'Arquivado')
    expect(navigation.router.push).toHaveBeenLastCalledWith('/produtos?estado=arquivado', {
      scroll: false,
    })
  })

  it.each(['pagina=abc', 'estado=xyz', 'pagina=0&estado=ativo'])(
    '%s volta a /produtos',
    async (query) => {
      resetNavigation(navigation, { query })
      await render()
      await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/produtos'))
    },
  )

  it('página vazia além do fim mostra o aviso com link para a primeira', async () => {
    resetNavigation(navigation, { query: 'pagina=9' })
    await render({
      productGateway: createFakeProductGateway({ list: paginateProducts(products(30)) }),
    })
    expect(await screen.findByText('Não há mais produtos.')).toBeTruthy()
    expect(
      screen.getByRole('link', { name: 'Ir para a primeira página' }).getAttribute('href'),
    ).toBe('/produtos')
  })

  it('?pagina=402 mostra o fim sem consultar o servidor', async () => {
    resetNavigation(navigation, { query: 'pagina=402' })
    const productGateway = createFakeProductGateway()
    await render({ productGateway })
    expect(await screen.findByText('Não há mais produtos.')).toBeTruthy()
    expect(productGateway.calls.list).toHaveLength(0)
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('ProductsScreen — 403', () => {
  it('recarrega as permissões e mostra acesso negado se a leitura foi retirada', async () => {
    const pending = deferred<Result<Product[]>>()
    const productGateway = createFakeProductGateway({ list: () => pending.promise })
    const { gateway } = await render({ productGateway })
    gateway.respond(
      'getIdentity',
      ok(
        buildIdentity({
          activeTenantId: 'tenant-a',
          memberships: [membership({ permissions: [] })],
        }),
      ),
    )
    await act(async () => pending.resolve(failResult('forbidden')))
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
  })

  it('se a leitura continuar, mostra a mensagem de permissão da lista', async () => {
    await render({
      permissions: READ_WRITE,
      productGateway: createFakeProductGateway({ list: failResult('forbidden') }),
    })
    expect(
      await screen.findByText('Você não tem permissão para ver os produtos desta loja.'),
    ).toBeTruthy()
  })
})
