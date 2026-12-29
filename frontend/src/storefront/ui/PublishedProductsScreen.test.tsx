// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import { selectTenantContextVersion } from '../../identity/state/selectors'
import { useAppSelector } from '../../store/hooks'
import type { PublishedPage, Result } from '../application/ports'
import {
  createFakeStorefrontGateway,
  publishedProduct,
  storefrontFail,
  storefrontOk,
} from '../application/testing/fakeStorefrontGateway'
import { PublishedProductsScreen } from './PublishedProductsScreen'
import { READ, renderStorefront, switchStore } from './testing/renderStorefront'

const navigation = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  usePathname: () => '/vitrine',
}))

beforeEach(() => {
  navigation.router.push.mockReset()
  navigation.router.replace.mockReset()
  navigation.params = new URLSearchParams()
})
afterEach(cleanup)

const page = (count: number, total = count): PublishedPage => ({
  items: Array.from({ length: count }, (_, index) =>
    publishedProduct({ productId: `p${index}`, name: `Produto ${index}` }),
  ),
  total,
})
const gatewayWith = (result: PublishedPage) =>
  createFakeStorefrontGateway({ listPublished: storefrontOk(result) })
const render = (storefrontGateway = gatewayWith(page(1)), permissions = READ) =>
  renderStorefront(<PublishedProductsScreen />, { storefrontGateway, permissions })
const EMPTY =
  'Nenhum produto publicado. A loja pública não mostra nenhum produto; publique-os pela página de cada produto.'

describe('PublishedProductsScreen', () => {
  it('sem storefront.content.read: acesso negado, sem consulta', async () => {
    const { storefrontGateway } = await render(gatewayWith(page(1)), [])
    expect(
      screen.getByRole('heading', { name: 'Você não tem permissão para acessar esta área.' }),
    ).toBeTruthy()
    expect(storefrontGateway.calls.listPublished).toEqual([])
  })

  it('carregando', async () => {
    const pending = deferred<Result<PublishedPage>>()
    await render(createFakeStorefrontGateway({ listPublished: () => pending.promise }))
    expect(screen.getByRole('status').textContent).toBe('Carregando produtos publicados…')
  })

  it('erro permite tentar de novo', async () => {
    const storefrontGateway = createFakeStorefrontGateway({
      listPublished: storefrontFail('unavailable'),
    })
    const { user } = await render(storefrontGateway)
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Serviço indisponível. Tente novamente em instantes.',
    )
    storefrontGateway.respond('listPublished', storefrontOk(page(1)))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByRole('link', { name: 'Produto 0' })).toBeTruthy()
  })

  it('lista vazia', async () => {
    await render(gatewayWith(page(0)))
    expect(await screen.findByText(EMPTY)).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Vitrine' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: 'Produtos publicados' })).toBeTruthy()
  })

  it.each([
    [1, '1 produto publicado'],
    [2, '2 produtos publicados'],
  ])('total %i', async (count, text) => {
    await render(gatewayWith(page(count)))
    expect(await screen.findByText(text)).toBeTruthy()
  })

  it('pede a página 1 e navega para a seguinte', async () => {
    const { user, storefrontGateway } = await render(gatewayWith(page(25, 26)))
    await screen.findByRole('link', { name: 'Produto 0' })
    expect(storefrontGateway.calls.listPublished[0]).toMatchObject({ limit: 25, offset: 0 })
    await user.click(screen.getByRole('button', { name: 'Próxima página' }))
    expect(navigation.router.push).toHaveBeenCalledWith('/vitrine?pagina=2', { scroll: false })
  })

  it('total múltiplo de 25 não oferece página vazia', async () => {
    await render(gatewayWith(page(25, 25)))
    await screen.findByRole('link', { name: 'Produto 0' })
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Próxima página' }).disabled).toBe(
      true,
    )
  })

  it('?pagina=2 consulta offset 25 e volta à primeira sem parâmetro', async () => {
    navigation.params = new URLSearchParams('pagina=2')
    const { user, storefrontGateway } = await render(gatewayWith(page(1, 26)))
    await screen.findByRole('link', { name: 'Produto 0' })
    expect(storefrontGateway.calls.listPublished[0]).toMatchObject({ offset: 25 })
    await user.click(screen.getByRole('button', { name: 'Página anterior' }))
    expect(navigation.router.push).toHaveBeenCalledWith('/vitrine', { scroll: false })
  })

  it('página além do fim leva de volta à primeira', async () => {
    navigation.params = new URLSearchParams('pagina=3')
    await render(gatewayWith(page(0, 2)))
    expect(await screen.findByText('Não há mais produtos.')).toBeTruthy()
    expect(
      screen.getByRole('link', { name: 'Ir para a primeira página' }).getAttribute('href'),
    ).toBe('/vitrine')
  })

  it('endereço inválido é corrigido sem consultar', async () => {
    navigation.params = new URLSearchParams('pagina=x')
    const { storefrontGateway } = await render()
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/vitrine'))
    expect(storefrontGateway.calls.listPublished).toEqual([])
  })

  it('a troca de loja descarta a lista e volta à página 1 da nova loja', async () => {
    navigation.params = new URLSearchParams('pagina=2')
    const storefrontGateway = gatewayWith(page(1, 26))
    const { store } = await render(storefrontGateway)
    await screen.findByRole('link', { name: 'Produto 0' })
    storefrontGateway.respond(
      'listPublished',
      storefrontOk({ items: [publishedProduct({ name: 'Da Beta' })], total: 1 }),
    )
    navigation.router.replace.mockImplementation(() => {
      navigation.params = new URLSearchParams()
    })
    await switchStore(store)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/vitrine'))
    expect(screen.queryByRole('link', { name: 'Produto 0' })).toBeNull()
  })

  // Na aplicação, o `SessionGate` remonta a página quando a nova loja é confirmada.
  it('mesmo remontada após a troca, não consulta a página 2 na nova loja', async () => {
    navigation.params = new URLSearchParams('pagina=2')
    function Remounting() {
      const version = useAppSelector(selectTenantContextVersion)
      return <PublishedProductsScreen key={version} />
    }
    const storefrontGateway = gatewayWith(page(1, 26))
    const { store } = await renderStorefront(<Remounting />, {
      storefrontGateway,
      permissions: READ,
    })
    await screen.findByRole('link', { name: 'Produto 0' })
    await switchStore(store)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/vitrine'))
    expect(storefrontGateway.calls.listPublished).toHaveLength(1)
  })

  it('a troca de loja relê e ignora a resposta atrasada', async () => {
    const late = deferred<Result<PublishedPage>>()
    let calls = 0
    const storefrontGateway = createFakeStorefrontGateway({
      listPublished: () =>
        calls++ === 0
          ? late.promise
          : storefrontOk({ items: [publishedProduct({ name: 'Da Beta' })], total: 1 }),
    })
    const { store } = await render(storefrontGateway)
    await switchStore(store)
    expect(await screen.findByRole('link', { name: 'Da Beta' })).toBeTruthy()
    await act(async () => late.resolve(storefrontOk(page(1))))
    expect(screen.queryByRole('link', { name: 'Produto 0' })).toBeNull()
  })
})
