// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  category,
  createFakeCategoryGateway,
  okResult as okCategories,
} from '../application/testing/fakeCategoryGateway'
import {
  createFakeProductGateway,
  failResult,
  okResult,
  PRODUCT_ID,
} from '../application/testing/fakeProductGateway'
import { ProductDetailScreen } from './ProductDetailScreen'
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

beforeEach(() => resetNavigation(navigation, { produtoId: PRODUCT_ID }))
afterEach(cleanup)

const roupas = category('roupas', 'Roupas')
const camisetas = category('camisetas', 'Camisetas')

async function setup() {
  const productGateway = createFakeProductGateway({ listCategories: okResult([roupas]) })
  const categoryGateway = createFakeCategoryGateway({ list: okCategories([roupas, camisetas]) })
  const rendered = await renderProducts(<ProductDetailScreen />, {
    productGateway,
    categoryGateway,
  })
  const section = await screen.findByRole('region', { name: 'Categorias' })
  await within(section).findByText('Roupas')
  return { ...rendered, section }
}

describe('ProductDetailScreen — categorias', () => {
  it('consulta as associadas ao abrir e o índice só ao abrir o diálogo', async () => {
    const { user, productGateway, categoryGateway, section } = await setup()
    expect(productGateway.calls.listCategories.map((call) => call.id)).toContain(PRODUCT_ID)
    expect(categoryGateway.calls.list).toHaveLength(0)
    await user.click(within(section).getByRole('button', { name: 'Editar categorias' }))
    await screen.findByRole('checkbox', { name: 'Camisetas' })
    expect(categoryGateway.calls.list.length).toBeGreaterThan(0)
  })

  it('após salvar, avisa e recarrega as associadas', async () => {
    const { user, productGateway, section } = await setup()
    await user.click(within(section).getByRole('button', { name: 'Editar categorias' }))
    await user.click(await screen.findByRole('checkbox', { name: 'Camisetas' }))
    productGateway.respond('listCategories', okResult([roupas, camisetas]))
    await user.click(screen.getByRole('button', { name: 'Salvar categorias' }))
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe('Categorias atualizadas.'),
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(await within(section).findByText('Camisetas')).toBeTruthy()
  })

  it('404 do produto ao salvar leva à mensagem neutra da página', async () => {
    const { user, productGateway, section } = await setup()
    await user.click(within(section).getByRole('button', { name: 'Editar categorias' }))
    await user.click(await screen.findByRole('checkbox', { name: 'Camisetas' }))
    productGateway.respond('replaceCategories', failResult('not_found'))
    productGateway.respond('get', failResult('not_found'))
    await user.click(screen.getByRole('button', { name: 'Salvar categorias' }))
    expect(await screen.findByText('Este produto não está disponível.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar aos produtos' })).toBeTruthy()
  })
})
