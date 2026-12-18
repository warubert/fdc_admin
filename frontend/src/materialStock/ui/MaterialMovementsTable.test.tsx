// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { materialMovement } from '../application/testing/fakeMaterialStockGateway'
import type { MovementsState } from '../state/materialStockSlice'
import { MaterialMovementsTable } from './MaterialMovementsTable'

afterEach(cleanup)

const state = (overrides: Partial<MovementsState> = {}): MovementsState => ({
  page: 1,
  status: 'ready',
  items: [],
  hasNext: false,
  error: null,
  requestId: 'r',
  ...overrides,
})

const show = (movements: MovementsState, handlers = {}) => {
  const onNavigate = vi.fn()
  const onRetry = vi.fn()
  render(
    <MaterialMovementsTable
      movements={movements}
      onNavigate={onNavigate}
      onRetry={onRetry}
      {...handlers}
    />,
  )
  return { onNavigate, onRetry }
}

describe('MaterialMovementsTable', () => {
  it('mostra colunas, data-label, quantidade com equivalência e saldo após', () => {
    show(
      state({
        items: [
          materialMovement({
            id: 'a',
            inputQuantity: '150',
            inputUnit: 'cm',
            quantityDelta: '1.5',
            balanceAfter: '13.5',
            reason: 'purchase_receipt',
            note: 'NF 10',
          }),
          materialMovement({
            id: 'b',
            type: 'outbound',
            inputQuantity: '-2.5',
            quantityDelta: '-2.5',
            balanceAfter: '12',
            reason: 'production_consumption',
          }),
        ],
      }),
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Movimentos' })).toBeTruthy()
    for (const name of ['Data', 'Tipo', 'Quantidade', 'Motivo', 'Observação', 'Saldo após']) {
      expect(screen.getByRole('columnheader', { name })).toBeTruthy()
    }
    const rows = screen.getAllByRole('row')
    expect(rows).toHaveLength(3)
    const first = within(rows[1])
    expect(first.getByText('+150 cm')).toBeTruthy()
    expect(first.getByText('= +1,5 m')).toBeTruthy()
    expect(first.getByText('Recebimento de compra')).toBeTruthy()
    expect(first.getByText('NF 10')).toBeTruthy()
    expect(first.getByText('13,5 m')).toBeTruthy()
    expect(first.getByText('Entrada')).toBeTruthy()
    const cells = rows[1].querySelectorAll('td')
    expect([...cells].map((cell) => cell.getAttribute('data-label'))).toEqual([
      'Data',
      'Tipo',
      'Quantidade',
      'Motivo',
      'Observação',
      'Saldo após',
    ])
    const second = within(rows[2])
    expect(second.getByText('−2,5 m')).toBeTruthy()
    expect(second.queryByText(/^= /)).toBeNull()
    expect(second.getByText('Consumo da produção')).toBeTruthy()
    expect(second.getByText('—')).toBeTruthy()
    expect(second.getByText('Saída')).toBeTruthy()
  })

  it('mostra a data no fuso da loja', () => {
    show(state({ items: [materialMovement({ occurredAt: '2026-12-18T17:05:00Z' })] }))
    expect(screen.getByText(/18\/12\/2026,? 14:05/)).toBeTruthy()
  })

  it('carregando', () => {
    show(state({ status: 'loading' }))
    expect(screen.getByRole('status').textContent).toBe('Carregando movimentos…')
  })

  it('vazio na página 1 e em página maior que 1', () => {
    show(state())
    expect(screen.getByText('Nenhum movimento registrado.')).toBeTruthy()
    cleanup()
    show(state({ page: 2 }))
    expect(screen.getByText('Não há movimentos mais antigos.')).toBeTruthy()
  })

  it('falha com "Tentar de novo"', async () => {
    const { onRetry } = show(state({ status: 'failed', error: { kind: 'network' } }))
    expect(screen.getByRole('alert').textContent).toBe('Não foi possível carregar os movimentos.')
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('paginação: Mais antigos na primeira página cheia e Mais recentes nas seguintes', async () => {
    const items = [materialMovement()]
    const first = show(state({ items, hasNext: true }))
    const nav = screen.getByRole('navigation', { name: 'Páginas de movimentos' })
    expect(within(nav).getByText('Página 1')).toBeTruthy()
    expect(
      (within(nav).getByRole('button', { name: /Mais recentes/ }) as HTMLButtonElement).disabled,
    ).toBe(true)
    await userEvent.click(within(nav).getByRole('button', { name: /Mais antigos/ }))
    expect(first.onNavigate).toHaveBeenCalledWith(2)
    cleanup()
    const second = show(state({ items, page: 3 }))
    expect(screen.queryByRole('button', { name: /Mais antigos/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /Mais recentes/ }))
    expect(second.onNavigate).toHaveBeenCalledWith(2)
  })

  it('sem paginação quando há uma única página', () => {
    show(state({ items: [materialMovement()] }))
    expect(screen.queryByRole('navigation')).toBeNull()
  })
})
