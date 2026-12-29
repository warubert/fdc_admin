// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeOrdersGateway,
  orderDetail,
  ordersFail,
  ordersOk,
  shipment,
} from '../application/testing/fakeOrdersGateway'
import { OrderDetailScreen } from './OrderDetailScreen'
import { ShipmentEventDialog } from './ShipmentEventDialog'
import { NOW, renderOrders, switchStore } from './testing/renderOrders'

const navigation = vi.hoisted(() => ({ params: { pedidoId: '' } }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => navigation.params,
}))

beforeEach(() => {
  navigation.params = { pedidoId: orderDetail().id }
})
afterEach(cleanup)

const order = orderDetail({
  status: 'confirmed',
  fulfillmentStatus: 'shipped',
  shipment: shipment(),
})
const submit = () => screen.getByRole('button', { name: /^(Acrescentar|Tentar de novo)$/ })

async function render(ordersGateway = createFakeOrdersGateway()) {
  const props = { onClose: vi.fn(), onDone: vi.fn() }
  const context = await renderOrders(<ShipmentEventDialog order={order} {...props} />, {
    ordersGateway,
  })
  return { ...context, ...props }
}

describe('ShipmentEventDialog', () => {
  it('oferece os seis tipos, avisa sobre a descrição e começa no relógio do store', async () => {
    await render()
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Selecione',
      'Em trânsito',
      'Saiu para entrega',
      'Tentativa sem sucesso',
      'Entregue',
      'Devolvido',
      'Correção de transportadora ou código',
    ])
    expect(screen.getByText('O comprador vê esta descrição.')).toBeTruthy()
    expect(screen.getByLabelText('Quando')).toHaveProperty('value', '2026-12-29T12:00')
    expect(screen.queryByLabelText('Transportadora')).toBeNull()
  })

  it('transportadora e código só na correção, com ao menos um', async () => {
    const { user, ordersGateway } = await render()
    await user.selectOptions(screen.getByLabelText('Tipo'), 'info_corrected')
    expect(screen.getByLabelText('Código de rastreio')).toBeTruthy()
    await user.click(submit())
    expect(screen.getByText('Informe a transportadora ou o código.')).toBeTruthy()
    expect(ordersGateway.calls.appendShipmentEvent).toEqual([])
    await user.type(screen.getByLabelText('Transportadora'), 'Nova')
    await user.click(submit())
    expect(ordersGateway.calls.appendShipmentEvent[0].request).toEqual({
      kind: 'info_corrected',
      occurred_at: NOW / 1000,
      description: null,
      carrier: 'Nova',
      tracking_code: null,
    })
  })

  it('exige o tipo', async () => {
    const { user, ordersGateway } = await render()
    await user.click(submit())
    expect(screen.getByLabelText('Tipo').getAttribute('aria-invalid')).toBe('true')
    expect(ordersGateway.calls.appendShipmentEvent).toEqual([])
  })

  it('rede: reenvia a mesma intenção; mudar um campo gera chave nova', async () => {
    const { user, ordersGateway } = await render(
      createFakeOrdersGateway({ appendShipmentEvent: ordersFail('network') }),
    )
    await user.selectOptions(screen.getByLabelText('Tipo'), 'in_transit')
    await user.click(submit())
    await screen.findByRole('alert')
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    await screen.findByRole('alert')
    await user.type(screen.getByLabelText('Descrição'), 'x')
    await user.click(submit())
    await screen.findByRole('alert')
    expect(ordersGateway.calls.appendShipmentEvent.map((call) => call.key)).toEqual([
      'key-1',
      'key-1',
      'key-2',
    ])
  })

  it('expedição encerrada tem mensagem própria e mantém os dados', async () => {
    const { user } = await render(
      createFakeOrdersGateway({
        appendShipmentEvent: ordersFail('conflict', { reason: 'shipment_closed' }),
      }),
    )
    await user.selectOptions(screen.getByLabelText('Tipo'), 'returned')
    await user.click(submit())
    expect((await screen.findByRole('alert')).textContent).toContain('A expedição já foi encerrada')
    expect(screen.getByLabelText('Tipo')).toHaveProperty('value', 'returned')
  })

  it('a troca de loja fecha o diálogo e descarta a intenção', async () => {
    const ordersGateway = createFakeOrdersGateway({
      getOrder: ordersOk(order),
      appendShipmentEvent: ordersFail('network'),
    })
    const { user, store } = await renderOrders(<OrderDetailScreen />, { ordersGateway })
    await user.click(await screen.findByRole('button', { name: 'Acrescentar evento' }))
    const dialog = within(screen.getByRole('dialog'))
    await user.selectOptions(dialog.getByLabelText('Tipo'), 'in_transit')
    await user.click(dialog.getByRole('button', { name: 'Acrescentar' }))
    await dialog.findByRole('alert')
    await switchStore(store)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
