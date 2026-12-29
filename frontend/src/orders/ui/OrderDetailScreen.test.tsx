// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeOrdersGateway,
  orderDetail,
  ordersFail,
  ordersOk,
  shipment,
} from '../application/testing/fakeOrdersGateway'
import type { OrderDetail } from '../domain/order'
import { OrderDetailScreen } from './OrderDetailScreen'
import { READ, READ_MANAGE, renderOrders, switchStore } from './testing/renderOrders'

const navigation = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: { pedidoId: '' },
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useParams: () => navigation.params,
  usePathname: () => `/pedidos/${navigation.params.pedidoId}`,
}))

beforeEach(() => {
  navigation.params = { pedidoId: orderDetail().id }
})
afterEach(cleanup)

const CUSTOMER = '6f1c3f0e-6a0a-4a52-9d4a-0f3c3a1d2b10'
const render = (
  order: OrderDetail = orderDetail(),
  permissions = READ_MANAGE,
  clock?: { now: () => number },
) => {
  const ordersGateway = createFakeOrdersGateway({ getOrder: ordersOk(order) })
  return renderOrders(<OrderDetailScreen />, { ordersGateway, permissions, clock })
}
const title = () => screen.findByRole('heading', { level: 1, name: 'Pedido nº 42' })
const section = (name: string) => within(screen.getByRole('region', { name }))
const actionButtons = () =>
  ['Confirmar pedido', 'Cancelar pedido', 'Expedir pedido', 'Acrescentar evento'].filter((name) =>
    screen.queryByRole('button', { name }),
  )

describe('OrderDetailScreen: leitura', () => {
  it('sem sales.orders.read: acesso negado, sem consulta', async () => {
    const { ordersGateway } = await render(orderDetail(), [])
    expect(
      screen.getByRole('heading', { name: 'Você não tem permissão para acessar esta área.' }),
    ).toBeTruthy()
    expect(ordersGateway.calls.getOrder).toEqual([])
  })

  it('404: pedido não encontrado, com volta à lista', async () => {
    await renderOrders(<OrderDetailScreen />, {
      ordersGateway: createFakeOrdersGateway({ getOrder: ordersFail('not_found') }),
    })
    expect(await screen.findByText('Pedido não encontrado.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar aos pedidos' }).getAttribute('href')).toBe(
      '/pedidos',
    )
  })

  it('identificador inválido não é consultado', async () => {
    navigation.params = { pedidoId: 'abc' }
    const { ordersGateway } = await render()
    expect(screen.getByText('Pedido não encontrado.')).toBeTruthy()
    expect(ordersGateway.calls.getOrder).toEqual([])
  })

  it('erro permite tentar de novo', async () => {
    const ordersGateway = createFakeOrdersGateway({ getOrder: ordersFail('unavailable') })
    const { user } = await renderOrders(<OrderDetailScreen />, { ordersGateway })
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Serviço indisponível. Tente de novo.',
    )
    ordersGateway.respond('getOrder', ordersOk(orderDetail()))
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await title()).toBeTruthy()
  })

  it('mostra estados, resumo, itens, totais, contato e entrega', async () => {
    await render(
      orderDetail({
        coupon: { code: 'BEMVINDA', discountType: 'percentage', discountValue: '10.00' },
        discount: '10.00',
        total: '105.90',
      }),
    )
    await title()
    for (const text of [
      'Pedido: Aguardando pagamento',
      'Pagamento: Pendente',
      'Atendimento: Não expedido',
    ]) {
      expect(screen.getByText(text)).toBeTruthy()
    }
    const summary = section('Resumo')
    expect(summary.getByText('28/12/2026, 10:00')).toBeTruthy()
    expect(summary.getByText('Prazo de pagamento')).toBeTruthy()
    expect(summary.getByText('31/12/2026, 10:00')).toBeTruthy()
    const cells = section('Itens')
      .getAllByRole('cell')
      .map((cell) => [cell.getAttribute('data-label'), cell.textContent])
    expect(cells).toEqual([
      ['Produto', 'Camiseta'],
      ['Variante', 'Azul M'],
      ['SKU', 'CAM-AZ-M'],
      ['Opções', 'Cor: Azul'],
      ['Qtd.', '2'],
      ['Preço unitário', 'R$ 50,00'],
      ['Subtotal', 'R$ 100,00'],
      ['Desconto', 'R$ 0,00'],
      ['Total', 'R$ 100,00'],
      ['Altura', '—'],
    ])
    expect(section('Itens').queryByRole('link')).toBeNull()
    const totals = section('Totais')
    for (const text of ['R$ 100,00', 'R$ 10,00', 'R$ 15,90', 'R$ 105,90', 'Cupom BEMVINDA']) {
      expect(totals.getByText(text)).toBeTruthy()
    }
    const contact = section('Contato')
    for (const text of ['Maria Teste', 'maria@example.test', '11999990000']) {
      expect(contact.getByText(text)).toBeTruthy()
    }
    const delivery = section('Entrega')
    for (const text of [
      'Avenida Exemplo, 100',
      'Centro, São Paulo - SP',
      'CEP 01310100, BR',
      'Entrega padrão: R$ 15,90',
      'Previsão: de 02/01/2027 a 06/01/2027',
    ]) {
      expect(delivery.getByText(text)).toBeTruthy()
    }
    expect(screen.queryByRole('region', { name: 'Expedição' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Ver pedidos deste cliente' })).toBeNull()
    expect(document.body.textContent).not.toMatch(/\bpag[oa]\b/i)
  })

  it('altura quando exigida, cancelamento e link do cliente', async () => {
    await render(
      orderDetail({
        status: 'cancelled',
        paymentStatus: 'cancelled',
        expiresAt: null,
        cancelledAt: '2026-12-29T13:00:00Z',
        cancelReason: 'other',
        cancelNote: 'Sem tecido',
        customerId: CUSTOMER,
        items: [{ ...orderDetail().items[0], requiresHeight: true, heightCm: 170 }],
      }),
    )
    await title()
    expect(screen.getByText('170 cm')).toBeTruthy()
    const summary = section('Resumo')
    expect(summary.queryByText('Prazo de pagamento')).toBeNull()
    expect(summary.getByText('Outro')).toBeTruthy()
    expect(summary.getByText('Sem tecido')).toBeTruthy()
    expect(
      screen.getByRole('link', { name: 'Ver pedidos deste cliente' }).getAttribute('href'),
    ).toBe(`/pedidos?cliente=${CUSTOMER}`)
  })

  it('expedição com eventos do mais antigo ao mais novo', async () => {
    const first = shipment().events[0]
    await render(
      orderDetail({
        status: 'confirmed',
        fulfillmentStatus: 'shipped',
        confirmedAt: '2026-12-28T14:00:00Z',
        shipment: shipment({
          status: 'in_transit',
          events: [
            first,
            {
              ...first,
              position: 2,
              kind: 'in_transit',
              occurredAt: '2026-12-29T12:00:00Z',
              description: 'Saiu do centro',
              carrier: null,
              trackingCode: null,
            },
          ],
        }),
      }),
    )
    await title()
    const area = section('Expedição')
    expect(area.getByText('BR123')).toBeTruthy()
    const events = area.getAllByRole('listitem').map((item) => item.textContent)
    expect(events).toHaveLength(2)
    expect(events[0]).toContain('Expedido')
    expect(events[0]).toContain('Correios')
    expect(events[1]).toContain('Em trânsito')
    expect(events[1]).toContain('29/12/2026, 09:00')
    expect(events[1]).toContain('Saiu do centro')
  })

  it('auditor não vê ações', async () => {
    await render(orderDetail(), READ)
    await title()
    expect(actionButtons()).toEqual([])
  })

  it('a troca de loja descarta o detalhe e relê na nova loja', async () => {
    const { store, ordersGateway } = await render()
    await title()
    ordersGateway.respond('getOrder', ordersFail('not_found'))
    await switchStore(store)
    expect(await screen.findByText('Pedido não encontrado.')).toBeTruthy()
    expect(screen.queryByText('maria@example.test')).toBeNull()
    expect(ordersGateway.calls.getOrder).toHaveLength(2)
  })
})

describe('OrderDetailScreen: ações oferecidas', () => {
  it.each<[string, Partial<OrderDetail>, string[]]>([
    ['aguardando', {}, ['Confirmar pedido', 'Cancelar pedido']],
    ['confirmado', { status: 'confirmed' }, ['Cancelar pedido', 'Expedir pedido']],
    [
      'expedido',
      { status: 'confirmed', fulfillmentStatus: 'shipped', shipment: shipment() },
      ['Acrescentar evento'],
    ],
    [
      'entregue',
      {
        status: 'confirmed',
        fulfillmentStatus: 'delivered',
        shipment: shipment({ status: 'delivered' }),
      },
      [],
    ],
    ['cancelado', { status: 'cancelled' }, []],
    ['vencido', { status: 'expired' }, []],
  ])('%s', async (_name, overrides, expected) => {
    await render(orderDetail(overrides))
    await title()
    expect(actionButtons()).toEqual(expected)
  })
})

const dialog = () => within(screen.getByRole('dialog'))

describe('OrderDetailScreen: confirmar e cancelar', () => {
  it('confirmar mostra o estado devolvido e mantém o pagamento pendente', async () => {
    const { user, ordersGateway } = await render()
    await title()
    ordersGateway.respond(
      'confirmOrder',
      ordersOk(
        orderDetail({
          status: 'confirmed',
          expiresAt: null,
          confirmedAt: '2026-12-29T14:00:00Z',
        }),
      ),
    )
    await user.click(screen.getByRole('button', { name: 'Confirmar pedido' }))
    await user.click(dialog().getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Pedido: Confirmado')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('Pedido confirmado.')).toBeTruthy()
    expect(screen.getByText('Pagamento: Pendente')).toBeTruthy()
    expect(section('Resumo').getByText('29/12/2026, 11:00')).toBeTruthy()
    expect(section('Resumo').queryByText('Prazo de pagamento')).toBeNull()
    expect(document.body.textContent).not.toMatch(/\bpag[oa]\b/i)
  })

  it('cancelar mostra motivo e observação', async () => {
    const { user, ordersGateway } = await render()
    await title()
    ordersGateway.respond(
      'cancelOrder',
      ordersOk(
        orderDetail({
          status: 'cancelled',
          paymentStatus: 'cancelled',
          expiresAt: null,
          cancelledAt: '2026-12-29T14:00:00Z',
          cancelReason: 'other',
          cancelNote: 'Sem tecido',
        }),
      ),
    )
    await user.click(screen.getByRole('button', { name: 'Cancelar pedido' }))
    await user.selectOptions(dialog().getByLabelText('Motivo'), 'other')
    await user.type(dialog().getByLabelText('Observação'), 'Sem tecido')
    await user.click(dialog().getByRole('button', { name: 'Cancelar pedido' }))
    expect(await screen.findByText('Pedido: Cancelado')).toBeTruthy()
    expect(screen.getByText('Sem tecido')).toBeTruthy()
    expect(screen.getByText('Pedido cancelado.')).toBeTruthy()
    expect(ordersGateway.calls.cancelOrder[0].request).toEqual({
      reason: 'other',
      note: 'Sem tecido',
    })
  })

  it('transição recusada: mensagem própria e detalhe atualizado', async () => {
    const { user, ordersGateway } = await render()
    await title()
    ordersGateway.respond(
      'confirmOrder',
      ordersFail('conflict', { reason: 'order_transition_not_allowed' }),
    )
    ordersGateway.respond('getOrder', ordersOk(orderDetail({ status: 'cancelled' })))
    await user.click(screen.getByRole('button', { name: 'Confirmar pedido' }))
    await user.click(dialog().getByRole('button', { name: 'Confirmar' }))
    expect((await dialog().findByRole('alert')).textContent).toContain(
      'O estado atual do pedido não permite esta operação.',
    )
    expect(screen.getByText('Pedido: Cancelado')).toBeTruthy()
    expect(dialog().getByRole('button', { name: 'Confirmar' })).toHaveProperty('disabled', true)
    await user.click(dialog().getByRole('button', { name: 'Voltar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('resultado incerto: relê e avisa, sem repetir', async () => {
    const { user, ordersGateway } = await render()
    await title()
    ordersGateway.respond('confirmOrder', ordersFail('network'))
    ordersGateway.respond('getOrder', ordersOk(orderDetail({ status: 'confirmed' })))
    await user.click(screen.getByRole('button', { name: 'Confirmar pedido' }))
    await user.click(dialog().getByRole('button', { name: 'Confirmar' }))
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Não foi possível confirmar o resultado; o pedido foi atualizado.',
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('Pedido: Confirmado')).toBeTruthy()
    expect(ordersGateway.calls.confirmOrder).toHaveLength(1)
  })

  it('403 mostra a falta de permissão', async () => {
    const { user, ordersGateway } = await render()
    await title()
    ordersGateway.respond('confirmOrder', ordersFail('forbidden'))
    await user.click(screen.getByRole('button', { name: 'Confirmar pedido' }))
    await user.click(dialog().getByRole('button', { name: 'Confirmar' }))
    expect((await dialog().findByRole('alert')).textContent).toBe(
      'Você não tem permissão para esta operação.',
    )
  })

  it('429 bloqueia os botões durante a espera', async () => {
    const { user, ordersGateway } = await render(orderDetail(), READ_MANAGE, { now: Date.now })
    await title()
    ordersGateway.respond('confirmOrder', ordersFail('unavailable', { retryAfterSeconds: 3600 }))
    await user.click(screen.getByRole('button', { name: 'Confirmar pedido' }))
    await user.click(dialog().getByRole('button', { name: 'Confirmar' }))
    await dialog().findByRole('alert')
    await user.click(dialog().getByRole('button', { name: 'Voltar' }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Cancelar pedido' })).toHaveProperty(
        'disabled',
        true,
      ),
    )
  })
})

describe('OrderDetailScreen: expedir e rastreio', () => {
  const confirmed = orderDetail({
    status: 'confirmed',
    expiresAt: null,
    confirmedAt: '2026-12-28T14:00:00Z',
  })
  const shipped = orderDetail({ ...confirmed, fulfillmentStatus: 'shipped', shipment: shipment() })

  it('expedir mostra o atendimento e o primeiro evento', async () => {
    const { user, ordersGateway } = await render(confirmed)
    await title()
    ordersGateway.respond('getOrder', ordersOk(shipped))
    await user.click(screen.getByRole('button', { name: 'Expedir pedido' }))
    await user.type(dialog().getByLabelText('Transportadora'), 'Correios')
    await user.click(dialog().getByRole('button', { name: 'Expedir' }))
    expect(await screen.findByText('Atendimento: Expedido')).toBeTruthy()
    expect(screen.getByText('Pedido expedido.')).toBeTruthy()
    expect(section('Expedição').getAllByRole('listitem')).toHaveLength(1)
    expect(actionButtons()).toEqual(['Acrescentar evento'])
  })

  it('depois de "Entregue" não há mais eventos', async () => {
    const { user, ordersGateway } = await render(shipped)
    await title()
    const delivered = shipment({ status: 'delivered' })
    ordersGateway.respond('appendShipmentEvent', ordersOk(delivered))
    ordersGateway.respond(
      'getOrder',
      ordersOk(orderDetail({ ...shipped, fulfillmentStatus: 'delivered', shipment: delivered })),
    )
    await user.click(screen.getByRole('button', { name: 'Acrescentar evento' }))
    await user.selectOptions(dialog().getByLabelText('Tipo'), 'delivered')
    await user.click(dialog().getByRole('button', { name: 'Acrescentar' }))
    expect(await screen.findByText('Atendimento: Entregue')).toBeTruthy()
    expect(screen.getByText('Evento acrescentado.')).toBeTruthy()
    expect(actionButtons()).toEqual([])
  })
})
