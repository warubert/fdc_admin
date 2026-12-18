// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakePriceGateway,
  variantPrice,
} from '../../pricing/application/testing/fakePriceGateway'
import { failResult, okResult, PRODUCT_ID } from '../application/testing/fakeProductGateway'
import { createFakeVariantGateway, variants } from '../application/testing/fakeVariantGateway'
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
const rowOf = (sku: string) => within(section()).getByRole('row', { name: new RegExp(sku) })

const PRICES: Record<string, string | null> = { 'v-1': '129.90', 'v-2': null, 'v-3': '0' }

function priceGateway() {
  return createFakePriceGateway({
    get: (variantId) =>
      PRICES[variantId]
        ? okResult(variantPrice({ variantId, amount: PRICES[variantId]! }))
        : failResult('not_found'),
  })
}

describe('ProductDetailScreen — preços (consulta)', () => {
  it('consulta uma vez cada variante da página e mostra o preço de cada linha', async () => {
    const gateway = priceGateway()
    await render({
      variantGateway: createFakeVariantGateway({ list: okResult(variants(3)) }),
      priceGateway: gateway,
      permissions: READ,
    })
    await within(await screen.findByRole('region', { name: 'Variantes' })).findByText('R$ 129,90')
    expect(within(rowOf('SKU-2')).getByText('Sem preço')).toBeTruthy()
    expect(within(rowOf('SKU-3')).getByText('R$ 0,00')).toBeTruthy()
    expect(gateway.calls.get.map((call) => call.variantId).sort()).toEqual(['v-1', 'v-2', 'v-3'])
  })

  it('uma falha isolada não afeta as outras linhas e "Tentar de novo" refaz só a consulta dela', async () => {
    const gateway = createFakePriceGateway({
      get: (variantId) =>
        variantId === 'v-2'
          ? failResult('network')
          : okResult(variantPrice({ variantId, amount: '10' })),
    })
    const { user } = await render({
      variantGateway: createFakeVariantGateway({ list: okResult(variants(3)) }),
      priceGateway: gateway,
    })
    await within(await screen.findByRole('region', { name: 'Variantes' })).findByText(
      'Preço indisponível.',
    )
    expect(within(rowOf('SKU-1')).getByText('R$ 10,00')).toBeTruthy()
    expect(within(rowOf('SKU-3')).getByText('R$ 10,00')).toBeTruthy()
    const before = gateway.calls.get.length
    gateway.respond('get', okResult(variantPrice({ variantId: 'v-2', amount: '7.5' })))
    await user.click(screen.getByRole('button', { name: 'Tentar carregar o preço de SKU-2' }))
    await within(rowOf('SKU-2')).findByText('R$ 7,50')
    expect(gateway.calls.get.slice(before).map((call) => call.variantId)).toEqual(['v-2'])
  })

  it('trocar de página das variantes descarta os preços anteriores', async () => {
    const all = variants(30)
    const gateway = createFakePriceGateway({
      get: (variantId) => okResult(variantPrice({ variantId, amount: '5' })),
    })
    const { user, store } = await render({
      variantGateway: createFakeVariantGateway({
        list: (_id, { limit, offset }) => okResult(all.slice(offset, offset + limit)),
      }),
      priceGateway: gateway,
    })
    await waitFor(() => expect(Object.keys(store.getState().prices.entries)).toHaveLength(25))
    await user.click(within(section()).getByRole('button', { name: 'Próxima página' }))
    await within(section()).findByText('SKU-26')
    await waitFor(() => {
      const ids = Object.keys(store.getState().prices.entries)
      expect(ids).toHaveLength(5)
      expect(ids).not.toContain('v-1')
    })
  })
})

const ONE = () => createFakeVariantGateway({ list: okResult(variants(1)) })

describe('ProductDetailScreen — preços (definir e alterar)', () => {
  it('define o preço de uma variante sem preço e mostra o valor enviado, sem nova consulta', async () => {
    const gateway = createFakePriceGateway()
    const { user } = await render({ variantGateway: ONE(), priceGateway: gateway })
    await within(await screen.findByRole('region', { name: 'Variantes' })).findByText('Sem preço')
    await user.click(screen.getByRole('button', { name: 'Definir preço de SKU-1' }))
    await user.type(screen.getByRole('textbox', { name: 'Preço (R$)' }), '129,90')
    await user.click(screen.getByRole('button', { name: 'Salvar preço' }))
    await within(rowOf('SKU-1')).findByText('R$ 129,90')
    expect(gateway.calls.set).toEqual([{ variantId: 'v-1', amount: '129.90' }])
    expect(gateway.calls.get).toHaveLength(1)
    expect(screen.getByText('Preço salvo.')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    // O foco volta ao botão de origem, que agora oferece "Alterar preço".
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Alterar preço de SKU-1' }),
    )
  })

  it('altera o preço existente', async () => {
    const gateway = createFakePriceGateway({
      get: okResult(variantPrice({ variantId: 'v-1', amount: '10.00' })),
    })
    const { user } = await render({ variantGateway: ONE(), priceGateway: gateway })
    await within(await screen.findByRole('region', { name: 'Variantes' })).findByText('R$ 10,00')
    await user.click(screen.getByRole('button', { name: 'Alterar preço de SKU-1' }))
    const input = screen.getByRole('textbox', { name: 'Preço (R$)' }) as HTMLInputElement
    expect(input.value).toBe('10,00')
    await user.clear(input)
    await user.type(input, '1.234,5')
    await user.click(screen.getByRole('button', { name: 'Salvar preço' }))
    await within(rowOf('SKU-1')).findByText('R$ 1.234,50')
    expect(gateway.calls.set).toEqual([{ variantId: 'v-1', amount: '1234.5' }])
  })

  it('variante arquivada mostra o preço, sem ação', async () => {
    const archived = variants(1).map((item) => ({ ...item, status: 'archived' as const }))
    const gateway = createFakePriceGateway({
      get: okResult(variantPrice({ variantId: 'v-1', amount: '10.00' })),
    })
    await render({
      variantGateway: createFakeVariantGateway({ list: okResult(archived) }),
      priceGateway: gateway,
    })
    await within(await screen.findByRole('region', { name: 'Variantes' })).findByText('R$ 10,00')
    expect(screen.queryByRole('button', { name: /preço de SKU-1/ })).toBeNull()
  })

  it('sem ação enquanto o preço carrega ou falhou', async () => {
    const gateway = createFakePriceGateway({ get: failResult('network') })
    await render({ variantGateway: ONE(), priceGateway: gateway })
    await within(await screen.findByRole('region', { name: 'Variantes' })).findByText(
      'Preço indisponível.',
    )
    expect(screen.queryByRole('button', { name: /(Definir|Alterar) preço de SKU-1/ })).toBeNull()
  })

  it('404 ao gravar fecha o diálogo, anuncia a indisponibilidade e recarrega a lista', async () => {
    const gateway = createFakePriceGateway({ set: failResult('not_found') })
    const variantGateway = ONE()
    const { user } = await render({ variantGateway, priceGateway: gateway })
    await within(await screen.findByRole('region', { name: 'Variantes' })).findByText('Sem preço')
    const lists = variantGateway.calls.list.length
    await user.click(screen.getByRole('button', { name: 'Definir preço de SKU-1' }))
    await user.type(screen.getByRole('textbox', { name: 'Preço (R$)' }), '10')
    await user.click(screen.getByRole('button', { name: 'Salvar preço' }))
    expect(await screen.findByText('Esta variante não está mais disponível.')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(variantGateway.calls.list.length).toBe(lists + 1))
  })
})
