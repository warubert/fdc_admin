// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred, ok } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result as IdentityResult } from '../../identity/application/ports'
import type { Identity } from '../../identity/domain/types'
import type { Result } from '../application/ports'
import {
  createFakeProductGateway,
  okResult,
  product,
  PRODUCT_ID,
} from '../application/testing/fakeProductGateway'
import {
  createFakePriceGateway,
  variantPrice,
} from '../../pricing/application/testing/fakePriceGateway'
import type { VariantPrice } from '../../pricing/domain/price'
import { createFakeVariantGateway, variant } from '../application/testing/fakeVariantGateway'
import type { Product } from '../domain/product'
import type { Variant } from '../domain/variant'
import { ProductDetailScreen } from './ProductDetailScreen'
import { resetNavigation, type ProductsNavigation } from './testing/renderProducts'
import { renderWithTwoStores, switchToBeta, twoStores } from './testing/twoStores'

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

const alfa = product({ name: 'Produto da Alfa' })

describe('ProductDetailScreen — troca de loja', () => {
  it('produto pendente da loja anterior: volta à lista e não mostra a resposta atrasada', async () => {
    const pending = deferred<Result<Product>>()
    const productGateway = createFakeProductGateway({ get: () => pending.promise })
    const { user, store } = await renderWithTwoStores(<ProductDetailScreen />, { productGateway })
    await screen.findByText('Carregando produto…')
    const loads = productGateway.calls.get.length

    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/produtos'))
    expect(store.getState().products.listRequired).toBe(false)

    await act(async () => pending.resolve(okResult(alfa)))
    expect(screen.queryByText('Produto da Alfa')).toBeNull()
    expect(store.getState().products.current.product).toBeNull()
    // O produto da loja anterior não é consultado na nova loja.
    expect(productGateway.calls.get.length).toBe(loads)
  })

  it('variantes pendentes da loja anterior não aparecem', async () => {
    const pending = deferred<Result<Variant[]>>()
    const productGateway = createFakeProductGateway({ get: okResult(alfa) })
    const variantGateway = createFakeVariantGateway({ list: () => pending.promise })
    const { user, store } = await renderWithTwoStores(<ProductDetailScreen />, {
      productGateway,
      variantGateway,
    })
    await screen.findByRole('heading', { level: 1, name: 'Produto da Alfa' })
    await screen.findByText('Carregando variantes…')

    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/produtos'))
    await act(async () => pending.resolve(okResult([variant({ sku: 'SKU-DA-ALFA' })])))
    expect(screen.queryByText('Produto da Alfa')).toBeNull()
    expect(screen.queryByText('SKU-DA-ALFA')).toBeNull()
    expect(store.getState().variants.items).toEqual([])
  })

  it('formulário de variante com alterações pede confirmação de descarte', async () => {
    const productGateway = createFakeProductGateway({ get: okResult(alfa) })
    const { user, variantGateway } = await renderWithTwoStores(<ProductDetailScreen />, {
      productGateway,
    })
    await screen.findByRole('heading', { level: 1, name: 'Produto da Alfa' })
    await user.click(await screen.findByRole('button', { name: 'Nova variante' }))
    await user.type(screen.getByRole('textbox', { name: /SKU/ }), 'rascunho')

    await switchToBeta(user)
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Descartar alterações' }))
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/produtos'))
    expect(screen.queryByDisplayValue('rascunho')).toBeNull()
    expect(variantGateway.calls.create).toHaveLength(0)
  })

  it('bloqueia as operações durante a troca', async () => {
    const productGateway = createFakeProductGateway({ get: okResult(alfa) })
    const { user, gateway } = await renderWithTwoStores(<ProductDetailScreen />, {
      productGateway,
    })
    await screen.findByRole('heading', { level: 1, name: 'Produto da Alfa' })
    const pending = deferred<IdentityResult<Identity>>()
    gateway.respond('selectTenant', () => pending.promise)

    await switchToBeta(user)
    // Os dados da loja anterior saem na hora; o que resta da página fica inerte.
    expect(screen.queryByText('Produto da Alfa')).toBeNull()
    expect(screen.getByText('Carregando produto…').closest('[inert]')).not.toBeNull()
    await act(async () => pending.resolve(ok(twoStores('tenant-b'))))
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/produtos'))
  })

  it('preço pendente da loja anterior não aparece na nova loja', async () => {
    const pending = deferred<Result<VariantPrice>>()
    const productGateway = createFakeProductGateway({ get: okResult(alfa) })
    const variantGateway = createFakeVariantGateway({ list: okResult([variant()]) })
    const priceGateway = createFakePriceGateway({ get: () => pending.promise })
    const { user, store } = await renderWithTwoStores(<ProductDetailScreen />, {
      productGateway,
      variantGateway,
      priceGateway,
    })
    await screen.findByText('CAM-AZUL-M')
    await waitFor(() => expect(priceGateway.calls.get).toHaveLength(1))

    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/produtos'))
    await act(async () => pending.resolve(okResult(variantPrice({ amount: '99.00' }))))
    expect(screen.queryByText('R$ 99,00')).toBeNull()
    expect(store.getState().prices.entries).toEqual({})
  })

  it('diálogo de preço com valor alterado pede descarte antes da troca', async () => {
    const productGateway = createFakeProductGateway({ get: okResult(alfa) })
    const variantGateway = createFakeVariantGateway({ list: okResult([variant()]) })
    const { user, priceGateway } = await renderWithTwoStores(<ProductDetailScreen />, {
      productGateway,
      variantGateway,
    })
    await user.click(await screen.findByRole('button', { name: 'Definir preço de CAM-AZUL-M' }))
    await user.type(screen.getByRole('textbox', { name: 'Preço (R$)' }), '12')

    await switchToBeta(user)
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Descartar alterações' }))
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/produtos'))
    expect(screen.queryByDisplayValue('12')).toBeNull()
    expect(priceGateway.calls.set).toHaveLength(0)
  })
})
