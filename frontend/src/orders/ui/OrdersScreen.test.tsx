// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeOrdersGateway,
  ordersFail,
  ordersOk,
  orderSummary,
} from '../application/testing/fakeOrdersGateway'
import type { OrderSummary } from '../domain/order'
import { OrdersScreen } from './OrdersScreen'
import { READ, renderOrders, switchStore } from './testing/renderOrders'

const navigation = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  usePathname: () => '/pedidos',
}))

beforeEach(() => {
  navigation.router.push.mockReset()
  navigation.router.replace.mockReset()
  navigation.params = new URLSearchParams()
})
afterEach(cleanup)

const CUSTOMER = '6f1c3f0e-6a0a-4a52-9d4a-0f3c3a1d2b10'
const gatewayWith = (items: OrderSummary[]) =>
  createFakeOrdersGateway({ listOrders: ordersOk({ items }) })
const render = (
  ordersGateway = gatewayWith([orderSummary()]),
  permissions = READ,
  clock?: { now: () => number },
) => renderOrders(<OrdersScreen />, { ordersGateway, permissions, clock })

describe('OrdersScreen', () => {
  it('sem sales.orders.read: acesso negado, sem consulta', async () => {
    const { ordersGateway } = await render(gatewayWith([]), [])
    expect(
      screen.getByRole('heading', { name: 'Você não tem permissão para acessar esta área.' }),
    ).toBeTruthy()
    expect(ordersGateway.calls.listOrders).toEqual([])
  })

  it('carregando', async () => {
    const pending = deferred<Result<{ items: OrderSummary[] }>>()
    await render(createFakeOrdersGateway({ listOrders: () => pending.promise }))
    expect(screen.getByRole('status').textContent).toBe('Carregando pedidos…')
  })

  it('erro permite tentar de novo', async () => {
    const gateway = createFakeOrdersGateway({ listOrders: ordersFail('unavailable') })
    const { user } = await render(gateway)
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Serviço indisponível. Tente de novo.',
    )
    gateway.respond('listOrders', ordersOk({ items: [orderSummary()] }))
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('link', { name: 'Pedido nº 42' })).toBeTruthy()
  })

  it('429 bloqueia a nova tentativa durante a espera', async () => {
    const gateway = createFakeOrdersGateway({
      listOrders: ordersFail('unavailable', { retryAfterSeconds: 30 }),
    })
    await renderOrders(<OrdersScreen />, {
      ordersGateway: gateway,
      permissions: READ,
      clock: { now: Date.now },
    })
    expect((await screen.findByRole('alert')).textContent).toContain('em 30 s')
    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: 'Tentar de novo' })).toHaveProperty(
        'disabled',
        true,
      ),
    )
  })

  it('vazio sem filtros e com filtros têm textos distintos', async () => {
    await render(gatewayWith([]))
    expect(await screen.findByText('Nenhum pedido ainda.')).toBeTruthy()
    cleanup()
    navigation.params = new URLSearchParams('estado=confirmed')
    await render(gatewayWith([]))
    expect(await screen.findByText('Nenhum pedido encontrado com esses filtros.')).toBeTruthy()
  })

  it('mostra número, data da loja, contato, itens, total e os três estados', async () => {
    await render(gatewayWith([orderSummary({ status: 'expired' })]))
    const link = await screen.findByRole('link', { name: 'Pedido nº 42' })
    expect(link.getAttribute('href')).toBe(`/pedidos/${orderSummary().id}`)
    const row = link.closest('tr') as HTMLElement
    const cells = within(row)
      .getAllByRole('cell')
      .map((cell) => [cell.getAttribute('data-label'), cell.textContent])
    expect(cells).toEqual([
      ['Número', 'Pedido nº 42'],
      ['Criado em', '28/12/2026, 10:00'],
      ['Contato', 'Maria Teste'],
      ['Itens', '2'],
      ['Total', 'R$ 115,90'],
      ['Pedido', 'Vencido'],
      ['Pagamento', 'Pendente'],
      ['Atendimento', 'Não expedido'],
    ])
    expect(document.body.textContent).not.toMatch(/\bpag[oa]\b/i)
  })

  it('lê os filtros do endereço na consulta', async () => {
    navigation.params = new URLSearchParams('estado=confirmed&numero=3&pagina=2')
    const { ordersGateway } = await render()
    await screen.findByRole('link', { name: 'Pedido nº 42' })
    expect(ordersGateway.calls.listOrders).toEqual([
      { status: 'confirmed', number: 3, limit: 25, offset: 25 },
    ])
    expect(screen.getByLabelText('Número')).toHaveProperty('value', '3')
  })

  it('aplicar filtros atualiza o endereço e volta à página 1', async () => {
    navigation.params = new URLSearchParams('pagina=2')
    const { user } = await render()
    await user.selectOptions(screen.getByLabelText('Estado do pedido'), 'confirmed')
    await user.selectOptions(screen.getByLabelText('Atendimento'), 'shipped')
    await user.type(screen.getByLabelText('Criado de'), '2026-12-01')
    await user.type(screen.getByLabelText('até'), '2026-12-29')
    await user.click(screen.getByRole('button', { name: 'Filtrar' }))
    expect(navigation.router.push).toHaveBeenCalledWith(
      '/pedidos?estado=confirmed&atendimento=shipped&de=2026-12-01&ate=2026-12-29',
      { scroll: false },
    )
  })

  it('erro de validação fica no campo, sem consultar', async () => {
    const { user, ordersGateway } = await render()
    await user.type(screen.getByLabelText('Criado de'), '2026-12-10')
    await user.type(screen.getByLabelText('até'), '2026-12-01')
    await user.type(screen.getByLabelText('Número'), '0')
    await user.click(screen.getByRole('button', { name: 'Filtrar' }))
    expect(screen.getByLabelText('até').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByLabelText('Número').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('A data final não pode ser anterior à inicial.')).toBeTruthy()
    expect(navigation.router.push).not.toHaveBeenCalled()
    expect(ordersGateway.calls.listOrders).toHaveLength(1)
  })

  it('"Limpar" volta à lista completa', async () => {
    navigation.params = new URLSearchParams('estado=confirmed')
    const { user } = await render()
    await user.click(screen.getByRole('button', { name: 'Limpar' }))
    expect(navigation.router.push).toHaveBeenCalledWith('/pedidos', { scroll: false })
  })

  it('"Próxima página" só quando a página veio cheia', async () => {
    await render()
    await screen.findByRole('link', { name: 'Pedido nº 42' })
    expect(screen.getByRole('button', { name: 'Próxima página' })).toHaveProperty('disabled', true)
    cleanup()
    const items = Array.from({ length: 25 }, (_, index) =>
      orderSummary({ id: `o${index}`, number: index + 1 }),
    )
    const { user } = await render(gatewayWith(items))
    await screen.findByRole('link', { name: 'Pedido nº 1' })
    await user.click(screen.getByRole('button', { name: 'Próxima página' }))
    expect(navigation.router.push).toHaveBeenCalledWith('/pedidos?pagina=2', { scroll: false })
  })

  it('página além do fim', async () => {
    navigation.params = new URLSearchParams('pagina=3')
    await render(gatewayWith([]))
    expect(await screen.findByText('Não há mais pedidos.')).toBeTruthy()
  })

  it('filtro de cliente ativo pode ser removido', async () => {
    navigation.params = new URLSearchParams(`cliente=${CUSTOMER}&estado=confirmed`)
    const { user, ordersGateway } = await render()
    expect(screen.getByText('Cliente selecionado')).toBeTruthy()
    expect(ordersGateway.calls.listOrders[0]).toMatchObject({ customer_id: CUSTOMER })
    await user.click(screen.getByRole('button', { name: 'Remover filtro de cliente' }))
    expect(navigation.router.push).toHaveBeenCalledWith('/pedidos?estado=confirmed', {
      scroll: false,
    })
  })

  it('endereço inválido é corrigido sem consultar', async () => {
    navigation.params = new URLSearchParams('cliente=maria&estado=confirmed')
    const { ordersGateway } = await render()
    expect(navigation.router.replace).toHaveBeenCalledWith('/pedidos?estado=confirmed')
    expect(ordersGateway.calls.listOrders).toEqual([])
  })

  it('a troca de loja recomeça sem filtros, na página 1', async () => {
    navigation.params = new URLSearchParams('estado=confirmed&pagina=2')
    const { store, ordersGateway } = await render()
    await screen.findByRole('link', { name: 'Pedido nº 42' })
    await switchStore(store)
    expect(navigation.router.replace).toHaveBeenCalledWith('/pedidos')
    expect(ordersGateway.calls.listOrders).toHaveLength(1)
    expect(screen.queryByRole('link', { name: 'Pedido nº 42' })).toBeNull()
  })
})
