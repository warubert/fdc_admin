// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { StatusMetricsTable } from './StatusMetricsTable'

afterEach(cleanup)

const cells = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent)

describe('StatusMetricsTable', () => {
  it('uma linha por estado, na ordem do servidor, com os rótulos de "Pedidos"', () => {
    render(
      <StatusMetricsTable
        rows={[
          { status: 'confirmed', orders: 3, total: '1300.00' },
          { status: 'awaiting_payment', orders: 1, total: '50.00' },
          { status: 'expired', orders: 0, total: '0.00' },
          { status: 'cancelled', orders: 2, total: '70.00' },
        ]}
      />,
    )
    const table = screen.getByRole('table', { name: 'Pedidos por estado' })
    expect(within(table).getAllByRole('row').slice(1).map(cells)).toEqual([
      ['Confirmado', '3', 'R$ 1.300,00'],
      ['Aguardando pagamento', '1', 'R$ 50,00'],
      ['Vencido', '0', 'R$ 0,00'],
      ['Cancelado', '2', 'R$ 70,00'],
    ])
  })
})
