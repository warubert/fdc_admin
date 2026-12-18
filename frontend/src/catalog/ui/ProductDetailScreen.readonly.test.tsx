// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ok } from '../../identity/application/testing/fakeIdentityGateway'
import {
  createFakeProductGateway,
  failResult,
  okResult,
  product,
  PRODUCT_ID,
} from '../application/testing/fakeProductGateway'
import {
  createFakePriceGateway,
  variantPrice,
} from '../../pricing/application/testing/fakePriceGateway'
import { createFakeVariantGateway, variant } from '../application/testing/fakeVariantGateway'
import type { ProductStatus } from '../domain/product'
import { ProductDetailScreen } from './ProductDetailScreen'
import {
  activeIdentity,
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

const variants = okResult([variant(), variant({ id: 'v-2', sku: 'CAM-OLD', status: 'archived' })])

describe('ProductDetailScreen — somente leitura', () => {
  it.each(['draft', 'active', 'archived'] as const)(
    '%s: nenhuma ação de escrita na página',
    async (status: ProductStatus) => {
      await renderProducts(<ProductDetailScreen />, {
        permissions: READ,
        productGateway: createFakeProductGateway({
          get: okResult(product({ status, activeVariantCount: 0 })),
        }),
        variantGateway: createFakeVariantGateway({ list: variants }),
      })
      await screen.findByRole('heading', { level: 1, name: 'Camiseta básica' })
      await screen.findByText('CAM-AZUL-M')
      // Só a paginação das variantes tem botões, e nenhum de escrita.
      const names = screen.getAllByRole('button').map((button) => button.textContent)
      expect(names).toEqual(['Página anterior', 'Próxima página'])
      expect(screen.queryByRole('columnheader', { name: 'Ações' })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Editar categorias' })).toBeNull()
    },
  )

  it('403 ao arquivar a variante avisa, recarrega permissões e, sem escrita, desabilita', async () => {
    const variantGateway = createFakeVariantGateway({
      list: variants,
      archive: failResult('forbidden'),
    })
    const { user, gateway } = await renderProducts(<ProductDetailScreen />, { variantGateway })
    const section = await screen.findByRole('region', { name: 'Variantes' })
    await user.click(await within(section).findByRole('button', { name: 'Arquivar CAM-AZUL-M' }))
    gateway.respond('getIdentity', ok(activeIdentity(READ)))
    const identityLoads = gateway.calls.getIdentity.length
    await user.click(screen.getByRole('button', { name: 'Arquivar variante' }))

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Você não tem permissão para esta ação.',
    )
    await waitFor(() => expect(gateway.calls.getIdentity.length).toBe(identityLoads + 1))
    await waitFor(() =>
      expect(
        (screen.getByRole('button', { name: 'Arquivar variante' }) as HTMLButtonElement).disabled,
      ).toBe(true),
    )
    expect(screen.getByRole('dialog', { name: 'Arquivar variante' })).toBeTruthy()
    expect(within(section).getByRole('cell', { name: 'CAM-AZUL-M' })).toBeTruthy()
  })

  it('403 ao mudar o estado avisa e mantém o produto', async () => {
    const productGateway = createFakeProductGateway({ archive: failResult('forbidden') })
    const { user, gateway } = await renderProducts(<ProductDetailScreen />, { productGateway })
    await screen.findByRole('heading', { level: 1, name: 'Camiseta básica' })
    const identityLoads = gateway.calls.getIdentity.length
    await user.click(screen.getByRole('button', { name: 'Arquivar' }))
    await user.click(screen.getByRole('button', { name: 'Arquivar produto' }))
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Você não tem permissão para esta ação.',
    )
    await waitFor(() => expect(gateway.calls.getIdentity.length).toBe(identityLoads + 1))
    expect(screen.getByRole('heading', { level: 1, name: 'Camiseta básica' })).toBeTruthy()
  })
})

describe('ProductDetailScreen — somente leitura no preço', () => {
  it('mostra os preços, inclusive o da variante arquivada, sem ações de preço', async () => {
    const priceGateway = createFakePriceGateway({
      get: (variantId) =>
        okResult(variantPrice({ variantId, amount: variantId === 'v-1' ? '129.90' : '5' })),
    })
    await renderProducts(<ProductDetailScreen />, {
      permissions: READ,
      productGateway: createFakeProductGateway({ get: okResult(product({ status: 'active' })) }),
      variantGateway: createFakeVariantGateway({ list: variants }),
      priceGateway,
    })
    expect(await screen.findByText('R$ 129,90')).toBeTruthy()
    expect(await screen.findByText('R$ 5,00')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /(Definir|Alterar) preço/ })).toBeNull()
  })

  it('com escrita, só a variante ativa tem ação de preço', async () => {
    const priceGateway = createFakePriceGateway({
      get: (variantId) => okResult(variantPrice({ variantId, amount: '5' })),
    })
    await renderProducts(<ProductDetailScreen />, {
      variantGateway: createFakeVariantGateway({ list: variants }),
      priceGateway,
    })
    expect(await screen.findByRole('button', { name: 'Alterar preço de CAM-AZUL-M' })).toBeTruthy()
    await screen.findAllByText('R$ 5,00')
    expect(screen.queryByRole('button', { name: 'Alterar preço de CAM-OLD' })).toBeNull()
  })
})
