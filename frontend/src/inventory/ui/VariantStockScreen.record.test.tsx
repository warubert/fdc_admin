// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { failResult, okResult } from '../../catalog/application/testing/fakeCategoryGateway'
import { PRODUCT_ID } from '../../catalog/application/testing/fakeProductGateway'
import { createFakeVariantGateway } from '../../catalog/application/testing/fakeVariantGateway'
import { resetNavigation, type ProductsNavigation } from '../../catalog/ui/testing/renderProducts'
import {
  createFakeStockGateway,
  stockMovement,
  stockSetResult,
} from '../application/testing/fakeStockGateway'
import {
  renderStockScreen,
  stockVariant,
  STOCK_ADJUST,
  STOCK_READ,
  VARIANT_ID,
} from './testing/renderStockScreen'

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

beforeEach(() => resetNavigation(navigation, { produtoId: PRODUCT_ID, varianteId: VARIANT_ID }))
afterEach(cleanup)

const open = () => screen.getByRole('button', { name: 'Definir quantidade' })

function gateway(overrides: Parameters<typeof createFakeStockGateway>[0] = {}) {
  return createFakeStockGateway({
    getBalance: okResult({ variantId: VARIANT_ID, quantity: 12 }),
    listMovements: okResult([stockMovement({ variantId: VARIANT_ID })]),
    ...overrides,
  })
}

type Rendered = Awaited<ReturnType<typeof renderStockScreen>>

async function setQuantity(user: Rendered['user'], quantity = '22') {
  await user.click(await screen.findByRole('button', { name: 'Definir quantidade' }))
  const field = screen.getByRole('textbox', { name: 'Quantidade' })
  await user.clear(field)
  await user.type(field, quantity)
  await user.click(screen.getByRole('button', { name: 'Salvar' }))
}

describe('VariantStockScreen — ação "Definir quantidade"', () => {
  it('aparece com inventory.stock.adjust e saldo pronto', async () => {
    await renderStockScreen({ stockGateway: gateway(), permissions: STOCK_ADJUST })
    expect(await screen.findByRole('button', { name: 'Definir quantidade' })).toBeTruthy()
  })

  it('não aparece sem inventory.stock.adjust', async () => {
    await renderStockScreen({ stockGateway: gateway(), permissions: STOCK_READ })
    await screen.findByText('12 un.', { selector: 'p' })
    expect(screen.queryByRole('button', { name: 'Definir quantidade' })).toBeNull()
  })

  it('também aparece em variante arquivada (o backend aceita)', async () => {
    await renderStockScreen({
      stockGateway: gateway(),
      permissions: STOCK_ADJUST,
      variantGateway: createFakeVariantGateway({
        list: okResult([stockVariant({ status: 'archived' })]),
      }),
    })
    await screen.findByText('Arquivada')
    expect(await screen.findByRole('button', { name: 'Definir quantidade' })).toBeTruthy()
  })

  it('não aparece enquanto o saldo não está pronto', async () => {
    await renderStockScreen({
      stockGateway: gateway({ getBalance: failResult('network') }),
      permissions: STOCK_ADJUST,
    })
    await screen.findByText('Estoque indisponível.')
    expect(screen.queryByRole('button', { name: 'Definir quantidade' })).toBeNull()
  })
})

describe('VariantStockScreen — definir quantidade', () => {
  it('sucesso: fecha, anuncia, atualiza o saldo com a quantidade e recarrega o histórico', async () => {
    const stockGateway = gateway({
      setStock: okResult(
        stockSetResult(VARIANT_ID, { quantity: 22, note: null }, { previousQuantity: 12 }),
      ),
    })
    const { user } = await renderStockScreen({ stockGateway, permissions: STOCK_ADJUST })
    await setQuantity(user)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByText('Estoque atualizado de 12 un. para 22 un.')).toBeTruthy()
    expect(within(screen.getByText('Saldo atual').parentElement!).getByText('22 un.')).toBeTruthy()
    await waitFor(() => expect(stockGateway.calls.listMovements).toHaveLength(2))
    expect(stockGateway.calls.listMovements[1].page).toEqual({ limit: 25, offset: 0 })
    expect(stockGateway.calls.getBalance).toHaveLength(1)
    expect(stockGateway.calls.setStock).toHaveLength(1)
    await waitFor(() => expect(document.activeElement).toBe(open()))
  })

  it('sem diferença: avisa que nada mudou', async () => {
    const stockGateway = gateway({
      setStock: okResult(
        stockSetResult(
          VARIANT_ID,
          { quantity: 12, note: null },
          { previousQuantity: 12, movement: null },
        ),
      ),
    })
    const { user } = await renderStockScreen({ stockGateway, permissions: STOCK_ADJUST })
    await setQuantity(user, '12')
    expect(await screen.findByText('O estoque já era de 12 un. Nada foi alterado.')).toBeTruthy()
  })

  it('sucesso a partir de uma página antiga volta ao histórico na primeira página', async () => {
    const full = Array.from({ length: 25 }, (_, index) =>
      stockMovement({ id: `m${index}`, variantId: VARIANT_ID }),
    )
    const stockGateway = gateway({ listMovements: okResult(full) })
    const { user } = await renderStockScreen({ stockGateway, permissions: STOCK_ADJUST })
    await user.click(await screen.findByRole('button', { name: 'Mais antigos' }))
    await screen.findByText('Página 2')
    await setQuantity(user)
    await waitFor(() => expect(screen.getByText('Página 1')).toBeTruthy())
    expect(stockGateway.calls.listMovements.at(-1)?.page.offset).toBe(0)
  })

  it('resultado incerto recarrega saldo e histórico e mantém o diálogo aberto', async () => {
    const stockGateway = gateway({ setStock: failResult('network') })
    const { user } = await renderStockScreen({ stockGateway, permissions: STOCK_ADJUST })
    await setQuantity(user)
    await screen.findByText(/Não foi possível confirmar se o estoque foi atualizado/)
    await waitFor(() => expect(stockGateway.calls.getBalance).toHaveLength(2))
    await waitFor(() => expect(stockGateway.calls.listMovements).toHaveLength(2))
    expect(screen.getByRole('dialog', { name: 'Definir quantidade' })).toBeTruthy()
    expect(stockGateway.calls.setStock).toHaveLength(1)
  })

  it('404 ao salvar fecha, anuncia e relocaliza a variante', async () => {
    const stockGateway = gateway({ setStock: failResult('not_found') })
    // A primeira localização acha a variante; a segunda (após o 404) já não a encontra.
    let calls = 0
    const variantGateway = createFakeVariantGateway({
      list: () => okResult(++calls === 1 ? [stockVariant()] : []),
    })
    const { user } = await renderStockScreen({
      stockGateway,
      variantGateway,
      permissions: STOCK_ADJUST,
    })
    await setQuantity(user)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(variantGateway.calls.list.length).toBeGreaterThanOrEqual(2))
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe(
      'Esta variante não está disponível.',
    )
  })
})
