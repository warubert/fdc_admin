// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeOrdersGateway,
  orderDetail,
  ordersFail,
  ordersOk,
  shipment,
} from '../application/testing/fakeOrdersGateway'
import { ShipOrderDialog } from './ShipOrderDialog'
import { NOW, renderOrders } from './testing/renderOrders'

afterEach(cleanup)

const order = orderDetail({ status: 'confirmed', confirmedAt: '2026-12-28T14:00:00Z' })
const submit = () => screen.getByRole('button', { name: /^(Expedir|Tentar de novo)$/ })

async function render(ordersGateway = createFakeOrdersGateway(), clock?: { now: () => number }) {
  const props = { onClose: vi.fn(), onDone: vi.fn() }
  const context = await renderOrders(<ShipOrderDialog order={order} {...props} />, {
    ordersGateway,
    clock,
  })
  return { ...context, ...props }
}

describe('ShipOrderDialog', () => {
  it('avisa da baixa e começa no instante do relógio do store', async () => {
    await render()
    expect(screen.getByText('Expedir baixa o estoque de todos os itens.')).toBeTruthy()
    expect(screen.getByLabelText('Expedido em')).toHaveProperty('value', '2026-12-29T12:00')
  })

  it('envia os três campos e a chave', async () => {
    const { user, ordersGateway, onDone } = await render()
    await user.type(screen.getByLabelText('Código de rastreio'), ' BR1 ')
    await user.click(submit())
    await vi.waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(ordersGateway.calls.shipOrder).toEqual([
      {
        orderId: order.id,
        key: 'key-1',
        request: { carrier: null, tracking_code: 'BR1', shipped_at: NOW / 1000 },
      },
    ])
  })

  it('valida no campo sem enviar', async () => {
    const { user, ordersGateway } = await render()
    await user.click(screen.getByLabelText('Transportadora'))
    await user.paste('a'.repeat(101))
    await user.click(submit())
    expect(screen.getByLabelText('Transportadora').getAttribute('aria-invalid')).toBe('true')
    expect(ordersGateway.calls.shipOrder).toEqual([])
  })

  it('rede: tentar de novo reusa a chave; mudar os dados gera outra', async () => {
    const { user, ordersGateway } = await render(
      createFakeOrdersGateway({ shipOrder: ordersFail('network') }),
    )
    await user.click(submit())
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Não foi possível confirmar o resultado.',
    )
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    await screen.findByRole('alert')
    await user.type(screen.getByLabelText('Transportadora'), 'X')
    await user.click(submit())
    await screen.findByRole('alert')
    const calls = ordersGateway.calls.shipOrder
    expect(calls.map((call) => call.key)).toEqual(['key-1', 'key-1', 'key-2'])
    expect(calls[1].request).toEqual(calls[0].request)
  })

  it.each([
    ['insufficient_stock', 'Falta estoque para expedir todos os itens. Nada foi baixado.'],
    [
      'idempotency_key_conflict',
      'Este envio já foi usado com outros dados. Revise e envie de novo.',
    ],
  ] as const)('%s mantém os dados', async (reason, message) => {
    const { user } = await render(
      createFakeOrdersGateway({ shipOrder: ordersFail('conflict', { reason }) }),
    )
    await user.type(screen.getByLabelText('Transportadora'), 'Correios')
    await user.click(submit())
    expect((await screen.findByRole('alert')).textContent).toBe(message)
    expect(screen.getByLabelText('Transportadora')).toHaveProperty('value', 'Correios')
  })

  it('429 mostra a espera e bloqueia', async () => {
    const { user } = await render(
      createFakeOrdersGateway({
        shipOrder: ordersFail('unavailable', { retryAfterSeconds: 3600 }),
      }),
      { now: Date.now },
    )
    await user.click(submit())
    expect((await screen.findByRole('alert')).textContent).toContain('em 3600 s')
    expect(submit()).toHaveProperty('disabled', true)
  })

  it('fechar com dados digitados pede confirmação', async () => {
    const { user, onClose } = await render(
      createFakeOrdersGateway({ shipOrder: ordersOk(shipment()) }),
    )
    await user.type(screen.getByLabelText('Transportadora'), 'X')
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(screen.getByRole('button', { name: 'Descartar alterações' })).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
  })
})
