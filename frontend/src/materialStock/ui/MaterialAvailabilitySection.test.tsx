// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { materialAvailability } from '../application/testing/fakeMaterialStockGateway'
import type { MaterialAvailability } from '../domain/materialStock'
import type { Loadable } from '../state/materialStockSlice'
import { MaterialAvailabilitySection } from './MaterialAvailabilitySection'

afterEach(cleanup)

const loadable = (
  overrides: Partial<Loadable<MaterialAvailability>> = {},
): Loadable<MaterialAvailability> => ({
  status: 'ready',
  data: materialAvailability(),
  error: null,
  requestId: 'r',
  ...overrides,
})

const show = (availability: Loadable<MaterialAvailability>) => {
  const onRetry = vi.fn()
  render(<MaterialAvailabilitySection availability={availability} onRetry={onRetry} />)
  return { onRetry }
}

const reservation = {
  id: 'r1',
  originKind: 'production_order',
  originId: 'o1',
  quantity: '15',
  consumedQuantity: '5',
  createdAt: '2026-12-18T17:05:00Z',
}

describe('MaterialAvailabilitySection', () => {
  it('mostra título, explicação e os totais na unidade-base', () => {
    show(
      loadable({
        data: materialAvailability({ onHand: '12.5', reserved: '2', available: '10.5' }),
      }),
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Disponibilidade' })).toBeTruthy()
    expect(
      screen.getByText('Saldo físico menos as reservas das ordens de produção ativas.'),
    ).toBeTruthy()
    const list = screen.getByText('Saldo físico').closest('dl') as HTMLElement
    expect(within(list).getByText('12,5 m')).toBeTruthy()
    expect(within(list).getByText('Reservado')).toBeTruthy()
    expect(within(list).getByText('2 m')).toBeTruthy()
    expect(within(list).getByText('Disponível')).toBeTruthy()
    expect(within(list).getByText('10,5 m')).toBeTruthy()
  })

  it('disponível negativo mostra "Falta" sem alerta', () => {
    show(loadable({ data: materialAvailability({ reserved: '15', available: '-2.5' }) }))
    expect(screen.getByText('\u22122,5 m')).toBeTruthy()
    expect(screen.getByText('Falta')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('lista as reservas com origem, reservado, consumido, restante e data no fuso', () => {
    show(
      loadable({
        data: materialAvailability({
          reservations: [reservation, { ...reservation, id: 'r2', originKind: 'outro' }],
        }),
      }),
    )
    const table = screen.getByRole('table', { name: 'Reservas ativas' })
    for (const name of ['Origem', 'Reservado', 'Consumido', 'Restante', 'Criada em']) {
      expect(within(table).getByRole('columnheader', { name })).toBeTruthy()
    }
    const rows = within(table).getAllByRole('row')
    expect(rows).toHaveLength(3)
    const first = within(rows[1])
    expect(first.getByText('Ordem de produção')).toBeTruthy()
    expect(first.getByText('15 m')).toBeTruthy()
    expect(first.getByText('5 m')).toBeTruthy()
    expect(first.getByText('10 m')).toBeTruthy()
    expect(first.getByText(/18\/12\/2026,? 14:05/)).toBeTruthy()
    expect(within(rows[2]).getByText('Outra origem')).toBeTruthy()
  })

  it('sem reservas', () => {
    show(loadable())
    expect(screen.getByText('Nenhuma reserva ativa.')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('lista truncada', () => {
    show(loadable({ data: materialAvailability({ reservations: [reservation], truncated: true }) }))
    expect(screen.getByText('Há mais reservas ativas do que as listadas.')).toBeTruthy()
  })

  it('carregando', () => {
    show(loadable({ status: 'loading', data: null }))
    expect(screen.getByText('Carregando disponibilidade…')).toBeTruthy()
  })

  it('falha com nova tentativa', async () => {
    const { onRetry } = show(loadable({ status: 'failed', data: null, error: { kind: 'network' } }))
    expect(screen.getByText('Disponibilidade indisponível.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
