// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeOrdersGateway,
  orderDetail,
  ordersFail,
  ordersOk,
} from '../application/testing/fakeOrdersGateway'
import type { OrderDetail } from '../domain/order'
import { ConfirmOrderDialog } from './ConfirmOrderDialog'
import { renderOrders } from './testing/renderOrders'

afterEach(cleanup)

async function render(ordersGateway = createFakeOrdersGateway(), clock?: { now: () => number }) {
  const props = { onClose: vi.fn(), onDone: vi.fn(), onUncertain: vi.fn() }
  const context = await renderOrders(<ConfirmOrderDialog order={orderDetail()} {...props} />, {
    ordersGateway,
    clock,
  })
  return { ...context, ...props }
}

describe('ConfirmOrderDialog', () => {
  it('diz que não registra pagamento', async () => {
    await render()
    expect(screen.getByRole('dialog', { name: 'Confirmar pedido nº 42' })).toBeTruthy()
    expect(
      screen.getByText(
        'A loja aceita o pedido e o estoque fica reservado até a expedição. Esta ação não registra pagamento: o pagamento continua pendente.',
      ),
    ).toBeTruthy()
  })

  it('bloqueia o botão durante o envio', async () => {
    const pending = deferred<Result<OrderDetail>>()
    const { user, ordersGateway, onDone } = await render(
      createFakeOrdersGateway({ confirmOrder: () => pending.promise }),
    )
    const confirm = screen.getByRole('button', { name: 'Confirmar' })
    await user.click(confirm)
    expect(confirm).toHaveProperty('disabled', true)
    await user.click(confirm)
    expect(ordersGateway.calls.confirmOrder).toHaveLength(1)
    pending.resolve(ordersOk(orderDetail({ status: 'confirmed' })))
    await vi.waitFor(() => expect(onDone).toHaveBeenCalled())
  })

  it('429: mostra a espera e bloqueia', async () => {
    const { user } = await render(
      createFakeOrdersGateway({
        confirmOrder: ordersFail('unavailable', { retryAfterSeconds: 3600 }),
      }),
      { now: Date.now },
    )
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Muitas requisições. Tente de novo em 3600 s.',
    )
    expect(screen.getByRole('button', { name: 'Confirmar' })).toHaveProperty('disabled', true)
  })
})
