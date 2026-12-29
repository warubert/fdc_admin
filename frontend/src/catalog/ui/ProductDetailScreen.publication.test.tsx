// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeStorefrontGateway,
  publishedPublication,
  storefrontOk,
} from '../../storefront/application/testing/fakeStorefrontGateway'
import {
  createFakeProductGateway,
  okResult,
  product,
  PRODUCT_ID,
} from '../application/testing/fakeProductGateway'
import { ProductDetailScreen } from './ProductDetailScreen'
import {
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

beforeEach(() => resetNavigation(navigation, { produtoId: PRODUCT_ID }))
afterEach(cleanup)

const STOREFRONT = [...READ_WRITE, 'storefront.content.read', 'storefront.content.manage']
const active = () => createFakeProductGateway({ get: okResult(product({ status: 'active' })) })

describe('ProductDetailScreen — vitrine', () => {
  it('mostra a seção depois do cabeçalho e antes das fotos', async () => {
    await renderProducts(<ProductDetailScreen />, {
      permissions: STOREFRONT,
      productGateway: active(),
    })
    const section = await screen.findByRole('region', { name: 'Vitrine' })
    const photo = screen.getByRole('region', { name: 'Foto' })
    const following = Node.DOCUMENT_POSITION_FOLLOWING
    expect(screen.getByRole('banner').compareDocumentPosition(section) & following).toBeTruthy()
    expect(section.compareDocumentPosition(photo) & following).toBeTruthy()
  })

  // Gestor de estoque: vê o catálogo, mas não a vitrine.
  it('sem storefront.content.read não há seção nem consulta', async () => {
    const storefrontGateway = createFakeStorefrontGateway()
    await renderProducts(<ProductDetailScreen />, {
      permissions: ['catalog.products.read', 'inventory.stock.read'],
      productGateway: active(),
      storefrontGateway,
    })
    await screen.findByRole('heading', { level: 1, name: 'Camiseta básica' })
    expect(screen.queryByRole('region', { name: 'Vitrine' })).toBeNull()
    expect(storefrontGateway.calls.getPublication).toEqual([])
  })

  it('arquivar o produto relê a publicação e mostra oculto', async () => {
    const productGateway = active()
    const storefrontGateway = createFakeStorefrontGateway({
      getPublication: storefrontOk(publishedPublication()),
    })
    const { user } = await renderProducts(<ProductDetailScreen />, {
      permissions: STOREFRONT,
      productGateway,
      storefrontGateway,
    })
    await screen.findByText('Publicado e visível')
    productGateway.respond('get', okResult(product({ status: 'archived' })))
    storefrontGateway.respond(
      'getPublication',
      storefrontOk(publishedPublication({ catalogStatus: 'archived', visible: false })),
    )
    await user.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Arquivar' }))
    await user.click(screen.getByRole('button', { name: 'Arquivar produto' }))
    expect(await screen.findByText('Publicado, mas oculto na loja')).toBeTruthy()
  })
})
