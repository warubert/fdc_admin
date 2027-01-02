// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { ColumnChart, type ChartPoint } from './ColumnChart'

afterEach(cleanup)

const POINTS: ChartPoint[] = [
  { key: 'a', label: '1', title: '01/12/2026', value: 2, text: '2 vendas' },
  { key: 'b', label: '2', title: '02/12/2026', value: 0, text: 'nenhuma venda' },
  { key: 'c', label: '3', title: '03/12/2026', value: null, text: 'sem custo cadastrado' },
  { key: 'd', label: '4', title: '04/12/2026', value: -4, text: '−4' },
]
const chart = () => {
  render(<ColumnChart title="Vendas por dia" points={POINTS} formatTick={String} />)
  return screen.getByRole('group', { name: /^Vendas por dia/ })
}
const bars = (group: HTMLElement) => [...group.querySelectorAll<HTMLElement>('[data-bar]')]

describe('ColumnChart', () => {
  it('desenha uma coluna por valor diferente de zero, a partir da linha do zero', () => {
    const drawn = bars(chart()).map((bar) => [bar.style.bottom, bar.style.height])
    // Escala de −4 a 2: o zero fica a dois terços da altura.
    expect(drawn).toHaveLength(2)
    expect(parseFloat(drawn[0][0])).toBeCloseTo(66.67, 1)
    expect(parseFloat(drawn[0][1])).toBeCloseTo(33.33, 1)
    expect(parseFloat(drawn[1][0])).toBeCloseTo(0, 1)
    expect(parseFloat(drawn[1][1])).toBeCloseTo(66.67, 1)
  })

  it('passar o ponteiro mostra o valor e o dia, inclusive de quem não tem coluna', () => {
    const group = chart()
    const columns = group.querySelectorAll('[data-column]')
    expect(screen.queryByTestId('chart-tooltip')).toBeNull()
    fireEvent.pointerEnter(columns[2])
    const tooltip = screen.getByTestId('chart-tooltip')
    expect(within(tooltip).getByText('sem custo cadastrado')).toBeTruthy()
    expect(within(tooltip).getByText('03/12/2026')).toBeTruthy()
    fireEvent.pointerLeave(columns[2].parentElement!)
    expect(screen.queryByTestId('chart-tooltip')).toBeNull()
  })

  it('as setas percorrem os valores pelo teclado', async () => {
    const user = userEvent.setup()
    chart()
    await user.tab()
    expect(screen.getByTestId('chart-tooltip').textContent).toContain('01/12/2026')
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('chart-tooltip').textContent).toContain('02/12/2026')
    await user.keyboard('{End}{ArrowRight}')
    expect(screen.getByTestId('chart-tooltip').textContent).toContain('04/12/2026')
    await user.keyboard('{Home}{ArrowLeft}')
    expect(screen.getByTestId('chart-tooltip').textContent).toContain('01/12/2026')
    await user.tab()
    expect(screen.queryByTestId('chart-tooltip')).toBeNull()
  })
})
