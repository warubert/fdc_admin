// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeProductGateway,
  okResult,
  product,
  PRODUCT_ID,
} from '../application/testing/fakeProductGateway'
import { createFakeVariantGateway, variant } from '../application/testing/fakeVariantGateway'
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

const section = () => screen.getByRole('region', { name: 'Variantes' })
const rowOf = (sku: string) => within(section()).getByRole('row', { name: new RegExp(sku) })
const header = () => screen.getByRole('banner')

const VARIANTS = [
  variant({ id: 'v-1', sku: 'SKU-1', price: '99.90', effectivePrice: '99.90' }),
  variant({ id: 'v-2', sku: 'SKU-2', price: null, effectivePrice: '129.90' }),
  variant({ id: 'v-3', sku: 'SKU-3', price: null, effectivePrice: null }),
]

async function open(productOverrides = {}, permissions?: string[]) {
  const productGateway = createFakeProductGateway({
    get: okResult(product({ activeVariantCount: 3, ...productOverrides })),
  })
  const variantGateway = createFakeVariantGateway({ list: okResult(VARIANTS) })
  const rendered = await renderProducts(<ProductDetailScreen />, {
    productGateway,
    variantGateway,
    ...(permissions && { permissions }),
  })
  await within(await screen.findByRole('region', { name: 'Variantes' })).findByText('SKU-1')
  return rendered
}

describe('ProductDetailScreen — preços', () => {
  it('mostra o preço e a descrição do produto no cabeçalho', async () => {
    await open({ price: '129.90', description: 'Algodão orgânico.' })
    expect(within(header()).getByText('Preço: R$ 129,90')).toBeTruthy()
    expect(within(header()).getByText('Algodão orgânico.')).toBeTruthy()
  })

  it('produto sem preço mostra "Sem preço"', async () => {
    await open({ price: null })
    expect(within(header()).getByText('Preço: Sem preço')).toBeTruthy()
  })

  it('cada variante mostra o preço de venda do servidor e quando ele vem do produto', async () => {
    await open({}, READ)
    expect(within(rowOf('SKU-1')).getByText('R$ 99,90')).toBeTruthy()
    expect(within(rowOf('SKU-1')).queryByText('preço do produto')).toBeNull()
    expect(within(rowOf('SKU-2')).getByText('R$ 129,90')).toBeTruthy()
    expect(within(rowOf('SKU-2')).getByText('preço do produto')).toBeTruthy()
    expect(within(rowOf('SKU-3')).getByText('Sem preço')).toBeTruthy()
  })

  it('salvar o produto recarrega as variantes, cujo preço de venda pode ter mudado', async () => {
    const productGateway = createFakeProductGateway({
      get: okResult(product({ activeVariantCount: 3, price: '129.90' })),
    })
    const variantGateway = createFakeVariantGateway({ list: okResult(VARIANTS) })
    const { user } = await renderProducts(<ProductDetailScreen />, {
      productGateway,
      variantGateway,
    })
    await within(await screen.findByRole('region', { name: 'Variantes' })).findByText('SKU-1')
    const listsBefore = variantGateway.calls.list.length

    variantGateway.respond(
      'list',
      okResult(
        VARIANTS.map((item) =>
          item.price === null ? { ...item, effectivePrice: '139.90' } : item,
        ),
      ),
    )
    await user.click(within(header()).getByRole('button', { name: 'Editar produto' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar produto' })
    const price = within(dialog).getByLabelText('Preço (R$)')
    await user.clear(price)
    await user.type(price, '139,90')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))

    await waitFor(() => expect(within(rowOf('SKU-2')).getByText('R$ 139,90')).toBeTruthy())
    expect(variantGateway.calls.list.length).toBe(listsBefore + 1)
  })

  it('ativação recusada por falta de preço mostra a orientação, sem "Adicionar variante"', async () => {
    const { user, productGateway } = await open()
    productGateway.respond('activate', {
      ok: false,
      error: { kind: 'validation', reason: 'product_needs_price' },
    })
    await user.click(within(header()).getByRole('button', { name: 'Ativar' }))
    await user.click(screen.getByRole('button', { name: 'Ativar produto' }))
    expect(
      await screen.findByText(
        'Para ativar, toda variante ativa precisa de preço. Defina o preço do produto ou o da variante.',
      ),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Adicionar variante' })).toBeNull()
  })

  it('preço próprio é editado no formulário da variante', async () => {
    const { user, variantGateway } = await open()
    await user.click(within(rowOf('SKU-2')).getByRole('button', { name: 'Editar SKU-2' }))
    await user.type(screen.getByRole('textbox', { name: 'Preço próprio (R$)' }), '149,9')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(variantGateway.calls.update).toHaveLength(1))
    expect(variantGateway.calls.update[0].input.price).toBe('149.9')
  })
})
