// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeOrdersGateway,
  orderDetail,
  ordersFail,
} from '../application/testing/fakeOrdersGateway'
import { CancelOrderDialog } from './CancelOrderDialog'
import { renderOrders } from './testing/renderOrders'

afterEach(cleanup)

async function render(ordersGateway = createFakeOrdersGateway()) {
  const props = { onClose: vi.fn(), onDone: vi.fn(), onUncertain: vi.fn() }
  const context = await renderOrders(<CancelOrderDialog order={orderDetail()} {...props} />, {
    ordersGateway,
  })
  return { ...context, ...props }
}

const submit = () => screen.getByRole('button', { name: 'Cancelar pedido' })

describe('CancelOrderDialog', () => {
  it('oferece os cinco motivos da loja', async () => {
    await render()
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Selecione',
      'Pedido do cliente',
      'Falta de estoque',
      'Pagamento não recebido',
      'Suspeita de fraude',
      'Outro',
    ])
  })

  it('valida no campo sem enviar', async () => {
    const { user, ordersGateway } = await render()
    await user.click(submit())
    expect(screen.getByLabelText('Motivo').getAttribute('aria-invalid')).toBe('true')
    await user.selectOptions(screen.getByLabelText('Motivo'), 'other')
    await user.click(submit())
    expect(screen.getByLabelText('Observação').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Informe a observação.')).toBeTruthy()
    await user.click(screen.getByLabelText('Observação'))
    await user.paste('a'.repeat(501))
    await user.click(submit())
    expect(screen.getByText('Use no máximo 500 caracteres.')).toBeTruthy()
    expect(screen.getByText('501/500')).toBeTruthy()
    expect(ordersGateway.calls.cancelOrder).toEqual([])
  })

  it('erro do servidor aparece no diálogo mantendo os dados', async () => {
    const { user } = await render(
      createFakeOrdersGateway({ cancelOrder: ordersFail('unavailable') }),
    )
    await user.selectOptions(screen.getByLabelText('Motivo'), 'out_of_stock')
    await user.type(screen.getByLabelText('Observação'), 'texto')
    await user.click(submit())
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Serviço indisponível. Tente de novo.',
    )
    expect(screen.getByLabelText('Motivo')).toHaveProperty('value', 'out_of_stock')
    expect(screen.getByLabelText('Observação')).toHaveProperty('value', 'texto')
  })

  it('fechar com dados digitados pede confirmação de descarte', async () => {
    const { user, onClose } = await render()
    await user.selectOptions(screen.getByLabelText('Motivo'), 'out_of_stock')
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(onClose).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Descartar alterações' }))
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('sem dados, fecha direto', async () => {
    const { user, onClose } = await render()
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(onClose).toHaveBeenCalled()
  })
})
