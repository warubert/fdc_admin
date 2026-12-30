// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { OrderItem } from '../domain/order'
import { OrderItemsTable } from './OrderItemsTable'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const item = (overrides: Partial<OrderItem>): OrderItem => ({
  productId: 'p1',
  variantId: 'v1',
  productName: 'Camiseta',
  variantName: 'Azul M',
  sku: 'CAM-AZ-M',
  options: [],
  quantity: 1,
  unitPrice: '50.00',
  lineSubtotal: '50.00',
  discount: '0.00',
  lineTotal: '50.00',
  requiresHeight: true,
  heightCm: 160,
  ...overrides,
})

describe('OrderItemsTable', () => {
  it('mostra uma linha por altura quando a variante se repete (ADR-037)', () => {
    const consoleError = vi.spyOn(console, 'error')
    render(<OrderItemsTable items={[item({}), item({ quantity: 2, heightCm: 175 })]} />)
    const rows = screen.getAllByRole('row').slice(1)
    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getByText('160 cm')).toBeTruthy()
    expect(within(rows[1]).getByText('175 cm')).toBeTruthy()
    // Chave repetida apareceria aqui.
    expect(consoleError).not.toHaveBeenCalled()
  })
})
