// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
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
import {
  createFakeVariantGateway,
  paginateVariants,
  variant,
  variants,
} from '../application/testing/fakeVariantGateway'
import type { Variant } from '../domain/variant'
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
const section = () => screen.getByRole('region', { name: 'Variantes' })

describe('ProductDetailScreen — variantes', () => {
  it('consulta a página 1 das variantes do produto e mostra carregamento', async () => {
    const pending = deferred<Result<Variant[]>>()
    const variantGateway = createFakeVariantGateway({ list: () => pending.promise })
    await render({ variantGateway })
    const region = await screen.findByRole('region', { name: 'Variantes' })
    expect(within(region).getByText('Carregando variantes…')).toBeTruthy()
    expect(variantGateway.calls.list[0]).toMatchObject({
      productId: PRODUCT_ID,
      limit: 25,
      offset: 0,
    })
  })

  it('vazio mostra o aviso e "Nova variante" com escrita', async () => {
    await render()
    await screen.findByRole('heading', { level: 1, name: 'Camiseta básica' })
    expect(await within(section()).findByText('Nenhuma variante cadastrada.')).toBeTruthy()
    expect(within(section()).getByRole('button', { name: 'Nova variante' })).toBeTruthy()
  })

  it('sem escrita não oferece "Nova variante"', async () => {
    await render({ permissions: READ })
    await screen.findByRole('heading', { level: 1, name: 'Camiseta básica' })
    await within(section()).findByText('Nenhuma variante cadastrada.')
    expect(within(section()).queryByRole('button', { name: 'Nova variante' })).toBeNull()
  })

  it('falha mostra a mensagem e "Tentar novamente"', async () => {
    const variantGateway = createFakeVariantGateway({ list: failResult('unavailable') })
    const { user } = await render({ variantGateway })
    expect(
      await within(await screen.findByRole('region', { name: 'Variantes' })).findByText(
        'Serviço temporariamente indisponível. Tente novamente em instantes.',
      ),
    ).toBeTruthy()
    variantGateway.respond('list', okResult([variant()]))
    await user.click(within(section()).getByRole('button', { name: 'Tentar novamente' }))
    expect(await within(section()).findByText('CAM-AZUL-M')).toBeTruthy()
  })

  it('pagina com anterior e próxima', async () => {
    const variantGateway = createFakeVariantGateway({ list: paginateVariants(variants(30)) })
    const { user } = await render({ variantGateway })
    expect(
      await within(await screen.findByRole('region', { name: 'Variantes' })).findByText('SKU-1'),
    ).toBeTruthy()
    await user.click(within(section()).getByRole('button', { name: 'Próxima página' }))
    expect(await within(section()).findByText('SKU-26')).toBeTruthy()
    expect(variantGateway.calls.list.at(-1)).toMatchObject({ offset: 25 })
    expect(within(section()).getByText('Página 2')).toBeTruthy()
    await user.click(within(section()).getByRole('button', { name: 'Página anterior' }))
    expect(await within(section()).findByText('SKU-1')).toBeTruthy()
  })

  it('após criar volta à página 1 e recarrega o produto', async () => {
    const productGateway = createFakeProductGateway()
    const variantGateway = createFakeVariantGateway({ list: paginateVariants(variants(30)) })
    const { user } = await render({ productGateway, variantGateway })
    await within(await screen.findByRole('region', { name: 'Variantes' })).findByText('SKU-1')
    await user.click(within(section()).getByRole('button', { name: 'Próxima página' }))
    await within(section()).findByText('SKU-26')
    productGateway.respond('get', okResult(product({ activeVariantCount: 31 })))
    await user.click(within(section()).getByRole('button', { name: 'Nova variante' }))
    await user.type(screen.getByRole('textbox', { name: /^Nome/ }), 'Nova')
    await user.type(screen.getByRole('textbox', { name: /SKU/ }), 'nova')
    await user.click(screen.getByRole('button', { name: 'Criar variante' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Variante criada.'))
    expect(await within(section()).findByText('SKU-1')).toBeTruthy()
    expect(variantGateway.calls.list.at(-1)).toMatchObject({ offset: 0 })
    expect(await screen.findByText('Variantes ativas: 31')).toBeTruthy()
  })

  it('após editar recarrega a mesma página e o produto', async () => {
    const productGateway = createFakeProductGateway()
    const variantGateway = createFakeVariantGateway({ list: paginateVariants(variants(30)) })
    const { user } = await render({ productGateway, variantGateway })
    await within(await screen.findByRole('region', { name: 'Variantes' })).findByText('SKU-1')
    await user.click(within(section()).getByRole('button', { name: 'Próxima página' }))
    await within(section()).findByText('SKU-26')
    const loadsBefore = variantGateway.calls.list.length
    const productLoadsBefore = productGateway.calls.get.length
    await user.click(within(section()).getByRole('button', { name: 'Editar SKU-26' }))
    await user.click(screen.getByRole('button', { name: 'Adicionar opção' }))
    await user.type(screen.getByRole('combobox', { name: 'Nome da opção 1' }), 'Cor')
    await user.type(screen.getByRole('textbox', { name: 'Valor da opção 1' }), 'Azul')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Variante atualizada.'))
    await waitFor(() => expect(variantGateway.calls.list.length).toBe(loadsBefore + 1))
    expect(variantGateway.calls.list.at(-1)).toMatchObject({ offset: 25 })
    expect(productGateway.calls.get.length).toBe(productLoadsBefore + 1)
  })

  it('404 na edição fecha o formulário, avisa e recarrega o produto e as variantes', async () => {
    const productGateway = createFakeProductGateway()
    const variantGateway = createFakeVariantGateway({
      list: okResult([variant()]),
      update: failResult('not_found'),
    })
    const { user } = await render({ productGateway, variantGateway })
    await within(await screen.findByRole('region', { name: 'Variantes' })).findByText('CAM-AZUL-M')
    const loadsBefore = variantGateway.calls.list.length
    const productLoadsBefore = productGateway.calls.get.length
    await user.click(within(section()).getByRole('button', { name: 'Editar CAM-AZUL-M' }))
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe(
        'Esta variante ou o produto não está mais disponível.',
      ),
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(variantGateway.calls.list.length).toBe(loadsBefore + 1))
    expect(productGateway.calls.get.length).toBe(productLoadsBefore + 1)
  })

  it('404 ao arquivar fecha a confirmação, avisa, recarrega e leva o foco ao título', async () => {
    const productGateway = createFakeProductGateway()
    const variantGateway = createFakeVariantGateway({
      list: okResult([variant()]),
      archive: failResult('not_found'),
    })
    const { user } = await render({ productGateway, variantGateway })
    await within(await screen.findByRole('region', { name: 'Variantes' })).findByText('CAM-AZUL-M')
    const loadsBefore = variantGateway.calls.list.length
    const productLoadsBefore = productGateway.calls.get.length
    await user.click(within(section()).getByRole('button', { name: 'Arquivar CAM-AZUL-M' }))
    await user.click(screen.getByRole('button', { name: 'Arquivar variante' }))
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe(
        'Esta variante não está mais disponível.',
      ),
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(variantGateway.calls.list.length).toBe(loadsBefore + 1))
    expect(productGateway.calls.get.length).toBe(productLoadsBefore + 1)
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(section()).getByRole('heading', { level: 2, name: 'Variantes' }),
      ),
    )
  })
})
