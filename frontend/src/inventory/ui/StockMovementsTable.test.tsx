// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { stockMovement } from '../application/testing/fakeStockGateway'
import { initialStockState, type MovementsState } from '../state/stockSlice'
import { StockMovementsTable } from './StockMovementsTable'

afterEach(cleanup)

const movements = (overrides: Partial<MovementsState> = {}): MovementsState => ({
  ...initialStockState.movements,
  variantId: 'v1',
  status: 'ready',
  ...overrides,
})

function table(
  state: MovementsState,
  handlers: { onNavigate?: () => void; onRetry?: () => void } = {},
) {
  const onNavigate = vi.fn(handlers.onNavigate)
  const onRetry = vi.fn(handlers.onRetry)
  render(<StockMovementsTable movements={state} onNavigate={onNavigate} onRetry={onRetry} />)
  return { onNavigate, onRetry }
}

const ITEMS = [
  stockMovement({
    id: 'm1',
    type: 'inbound',
    delta: 10,
    reason: 'opening_stock',
    note: 'Contagem inicial',
    balanceAfter: 10,
    occurredAt: '2026-12-18T17:05:00Z',
  }),
  stockMovement({
    id: 'm2',
    type: 'outbound',
    delta: -3,
    reason: 'damage',
    note: null,
    balanceAfter: 7,
    occurredAt: '2026-12-18T18:00:00Z',
  }),
  stockMovement({
    id: 'm3',
    type: 'inbound',
    delta: 5,
    reason: 'internal_use',
    balanceAfter: 12,
  }),
  stockMovement({
    id: 'm4',
    type: 'outbound',
    delta: -5,
    reason: 'return',
    balanceAfter: 7,
  }),
  stockMovement({ id: 'm5', type: 'adjustment', delta: 1, reason: 'coisa_nova', balanceAfter: 8 }),
]

describe('StockMovementsTable', () => {
  it('mostra o título, as colunas e as linhas formatadas', () => {
    table(movements({ items: ITEMS }))
    expect(screen.getByRole('heading', { level: 2, name: 'Movimentos' })).toBeTruthy()
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Data',
      'Tipo',
      'Quantidade',
      'Motivo',
      'Observação',
      'Saldo após',
    ])
    const [first, second] = screen.getAllByRole('row').slice(1)
    expect(
      within(first)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual([
      '18/12/2026, 14:05',
      'Entrada',
      '+10',
      'Estoque inicial',
      'Contagem inicial',
      '10 un.',
    ])
    expect(
      within(second)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['18/12/2026, 15:00', 'Saída', '−3', 'Avaria', '—', '7 un.'])
    expect(within(first).getAllByRole('cell')[0].getAttribute('data-label')).toBe('Data')
    expect(within(first).getAllByRole('cell')[5].getAttribute('data-label')).toBe('Saldo após')
  })

  it('mostra os motivos manuais e o motivo desconhecido', () => {
    table(movements({ items: ITEMS }))
    expect(screen.getByText('Uso interno')).toBeTruthy()
    expect(screen.getByText('Devolução')).toBeTruthy()
    expect(screen.getByText('Outro motivo')).toBeTruthy()
    expect(screen.getByText('Ajuste')).toBeTruthy()
  })

  it('carregando', () => {
    table(movements({ status: 'loading' }))
    expect(screen.getByRole('status').textContent).toBe('Carregando movimentos…')
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('vazio na primeira página e em páginas seguintes', () => {
    const { onNavigate } = table(movements({ items: [], page: 1 }))
    expect(screen.getByText('Nenhum movimento registrado.')).toBeTruthy()
    expect(onNavigate).not.toHaveBeenCalled()
    cleanup()
    table(movements({ items: [], page: 3 }))
    expect(screen.getByText('Não há movimentos mais antigos.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Mais recentes' })).toBeTruthy()
  })

  it('falha com nova tentativa', async () => {
    const { onRetry } = table(movements({ status: 'failed', error: { kind: 'network' } }))
    expect(screen.getByRole('alert').textContent).toContain(
      'Não foi possível carregar os movimentos.',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('navega entre páginas conforme hasNext e a página', async () => {
    const { onNavigate } = table(movements({ items: ITEMS, page: 2, hasNext: true }))
    const nav = screen.getByRole('navigation', { name: 'Páginas de movimentos' })
    expect(within(nav).getByText('Página 2')).toBeTruthy()
    await userEvent.click(within(nav).getByRole('button', { name: 'Mais antigos' }))
    expect(onNavigate).toHaveBeenLastCalledWith(3)
    await userEvent.click(within(nav).getByRole('button', { name: 'Mais recentes' }))
    expect(onNavigate).toHaveBeenLastCalledWith(1)
  })

  it('na primeira página não há "Mais recentes"; sem próxima não há "Mais antigos"', () => {
    table(movements({ items: ITEMS, page: 1, hasNext: false }))
    expect(screen.queryByRole('button', { name: 'Mais recentes' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Mais antigos' })).toBeNull()
  })

  it('não oferece "Mais antigos" quando o próximo deslocamento passaria de 10.000', () => {
    table(movements({ items: ITEMS, page: 401, hasNext: true }))
    expect(screen.queryByRole('button', { name: 'Mais antigos' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Mais recentes' })).toBeTruthy()
  })
})

describe('StockMovementsTable: venda e pedido', () => {
  const sale = [stockMovement({ id: 's', reason: 'sale', delta: -1, orderId: 'pedido-1' })]
  const render_ = (items = sale, canReadOrders?: boolean) =>
    render(
      <StockMovementsTable
        movements={movements({ items })}
        canReadOrders={canReadOrders}
        onNavigate={vi.fn()}
        onRetry={vi.fn()}
      />,
    )

  it('liga a venda ao pedido para quem lê pedidos', () => {
    render_(sale, true)
    const link = screen.getByRole('link', { name: 'Venda, ver pedido' })
    expect(link.getAttribute('href')).toBe('/pedidos/pedido-1')
    expect(link.textContent).toBe('Venda (pedido)')
  })

  it.each([
    ['sem permissão', sale, false],
    ['sem pedido', [stockMovement({ reason: 'sale', delta: -1 })], true],
  ])('%s: só o texto', (_name, items, canReadOrders) => {
    render_(items, canReadOrders)
    expect(screen.getByText('Venda')).toBeTruthy()
    expect(screen.queryByRole('link')).toBeNull()
  })
})
