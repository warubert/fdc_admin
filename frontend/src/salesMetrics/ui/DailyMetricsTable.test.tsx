// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { DailyMetricsTable } from './DailyMetricsTable'

afterEach(cleanup)

/** A barra é decorativa: só é alcançada pelo atributo que a esconde dos leitores de tela. */
const barWidth = (row: HTMLElement) =>
  (row.querySelector('[aria-hidden="true"]')?.firstElementChild as HTMLElement | undefined)?.style
    .width

describe('DailyMetricsTable', () => {
  const rows = () =>
    within(screen.getByRole('table', { name: 'Evolução diária' }))
      .getAllByRole('row')
      .slice(1)

  it('uma linha por dia com data, vendas, total e barra proporcional', () => {
    render(
      <DailyMetricsTable
        days={[
          { date: '2026-12-27', orders: 2, total: '900.00' },
          { date: '2026-12-28', orders: 1, total: '450.00' },
          { date: '2026-12-29', orders: 0, total: '0.00' },
        ]}
      />,
    )
    expect(screen.getByRole('columnheader', { name: 'Proporção do total' })).toBeTruthy()
    expect(
      rows().map((row) =>
        within(row)
          .getAllByRole('cell')
          .map((cell) => cell.textContent),
      ),
    ).toEqual([
      ['27/12/2026', '2', 'R$ 900,00', ''],
      ['28/12/2026', '1', 'R$ 450,00', ''],
      ['29/12/2026', '0', 'R$ 0,00', ''],
    ])
    expect(rows().map(barWidth)).toEqual(['100%', '50%', '0%'])
  })

  it('todos zero: barras vazias', () => {
    render(
      <DailyMetricsTable
        days={[
          { date: '2026-12-28', orders: 0, total: '0.00' },
          { date: '2026-12-29', orders: 0, total: '0.00' },
        ]}
      />,
    )
    expect(rows().map(barWidth)).toEqual(['0%', '0%'])
  })
})
