// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeProductGateway,
  failResult,
  okResult,
  product,
  PRODUCT_ID,
} from '../application/testing/fakeProductGateway'
import { createFakeVariantGateway, variant } from '../application/testing/fakeVariantGateway'
import type { ProductStatus } from '../domain/product'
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

const HINT = 'É preciso ao menos uma variante ativa para ativar o produto.'
const header = () => screen.getByRole('banner')
const actionNames = () =>
  within(header())
    .getAllByRole('button')
    .map((button) => button.textContent)

async function open(status: ProductStatus, activeVariantCount = 1, permissions?: string[]) {
  const productGateway = createFakeProductGateway({
    get: okResult(product({ status, activeVariantCount })),
  })
  const variantGateway = createFakeVariantGateway({ list: okResult([variant()]) })
  const rendered = await renderProducts(<ProductDetailScreen />, {
    productGateway,
    variantGateway,
    ...(permissions && { permissions }),
  })
  await screen.findByRole('heading', { level: 1, name: 'Camiseta básica' })
  return rendered
}

describe('ProductDetailScreen — estados do produto', () => {
  it.each([
    ['draft', ['Editar produto', 'Ativar', 'Arquivar']],
    ['active', ['Editar produto', 'Arquivar']],
    ['archived', ['Editar produto', 'Reativar']],
  ] as const)('%s oferece as transições permitidas', async (status, names) => {
    await open(status)
    expect(actionNames()).toEqual(names)
  })

  it('sem variante ativa mostra a orientação junto de "Ativar"', async () => {
    await open('draft', 0)
    expect(within(header()).getByText(HINT)).toBeTruthy()
  })

  it('arquivado com zero variantes também orienta sobre a reativação', async () => {
    await open('archived', 0)
    expect(within(header()).getByText(HINT)).toBeTruthy()
  })

  it('ativo não mostra a orientação', async () => {
    await open('active', 0)
    expect(within(header()).queryByText(HINT)).toBeNull()
  })

  it('leitura não oferece ações de estado', async () => {
    await open('draft', 0, READ)
    expect(within(header()).queryAllByRole('button')).toHaveLength(0)
    expect(within(header()).queryByText(HINT)).toBeNull()
  })

  it.each([
    ['draft', 'Ativar', 'Ativar produto', 'Produto ativado.', 'active'],
    ['draft', 'Arquivar', 'Arquivar produto', 'Produto arquivado.', 'archived'],
    ['archived', 'Reativar', 'Reativar produto', 'Produto reativado.', 'active'],
  ] as const)(
    '%s → %s confirma, avisa e recarrega',
    async (status, action, confirmName, text, next) => {
      const { user, productGateway } = await open(status)
      const loads = productGateway.calls.get.length
      productGateway.respond('get', okResult(product({ status: next, activeVariantCount: 1 })))
      await user.click(within(header()).getByRole('button', { name: action }))
      await user.click(screen.getByRole('button', { name: confirmName }))
      await waitFor(() => expect(screen.getByRole('status').textContent).toBe(text))
      expect(screen.queryByRole('dialog')).toBeNull()
      await waitFor(() => expect(productGateway.calls.get.length).toBe(loads + 1))
    },
  )

  it('"Adicionar variante" após a recusa abre o formulário de variante', async () => {
    const { user, productGateway } = await open('draft', 0)
    productGateway.respond('activate', failResult('validation'))
    await user.click(within(header()).getByRole('button', { name: 'Ativar' }))
    await user.click(screen.getByRole('button', { name: 'Ativar produto' }))
    await user.click(await screen.findByRole('button', { name: 'Adicionar variante' }))
    expect(await screen.findByRole('dialog', { name: 'Nova variante' })).toBeTruthy()
    expect(screen.queryByRole('dialog', { name: 'Ativar produto' })).toBeNull()
  })

  it('arquivar variante recarrega o produto e as variantes', async () => {
    const productGateway = createFakeProductGateway({
      get: okResult(product({ status: 'draft', activeVariantCount: 1 })),
    })
    const variantGateway = createFakeVariantGateway({ list: okResult([variant()]) })
    const { user } = await renderProducts(<ProductDetailScreen />, {
      productGateway,
      variantGateway,
    })
    const section = await screen.findByRole('region', { name: 'Variantes' })
    await within(section).findByText('CAM-AZUL-M')
    const productLoads = productGateway.calls.get.length
    const variantLoads = variantGateway.calls.list.length
    variantGateway.respond('list', okResult([variant({ status: 'archived' })]))
    await user.click(within(section).getByRole('button', { name: 'Arquivar CAM-AZUL-M' }))
    await user.click(screen.getByRole('button', { name: 'Arquivar variante' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Variante arquivada.'))
    await waitFor(() => expect(variantGateway.calls.list.length).toBe(variantLoads + 1))
    expect(productGateway.calls.get.length).toBe(productLoads + 1)
    expect(await within(section).findByText('Arquivada')).toBeTruthy()
  })

  it('após arquivar a variante, o foco vai ao título da seção', async () => {
    const variantGateway = createFakeVariantGateway({ list: okResult([variant()]) })
    const { user } = await renderProducts(<ProductDetailScreen />, { variantGateway })
    const section = await screen.findByRole('region', { name: 'Variantes' })
    await user.click(await within(section).findByRole('button', { name: 'Arquivar CAM-AZUL-M' }))
    variantGateway.respond('list', okResult([variant({ status: 'archived' })]))
    await user.click(screen.getByRole('button', { name: 'Arquivar variante' }))
    await within(section).findByText('Arquivada')
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(section).getByRole('heading', { level: 2, name: 'Variantes' }),
      ),
    )
  })

  it('produto indisponível após uma ação leva o foco ao título da página', async () => {
    const { user, productGateway } = await open('draft')
    productGateway.respond('archive', failResult('not_found'))
    productGateway.respond('get', failResult('not_found'))
    await user.click(within(header()).getByRole('button', { name: 'Arquivar' }))
    await user.click(screen.getByRole('button', { name: 'Arquivar produto' }))
    const title = await screen.findByRole('heading', { level: 1, name: 'Produto' })
    await waitFor(() => expect(document.activeElement).toBe(title))
  })
})
