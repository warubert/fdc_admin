// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { failResult, okResult } from '../../catalog/application/testing/fakeCategoryGateway'
import { renderWithStore } from '../../test/renderWithStore'
import { loadVariantStock } from '../application/stockThunks'
import {
  createFakeStockGateway,
  type FakeStockGateway,
} from '../application/testing/fakeStockGateway'
import { VariantStockCell } from './VariantStockCell'

afterEach(cleanup)

function setup(stockGateway: FakeStockGateway) {
  const rendered = renderWithStore(
    <table>
      <tbody>
        <tr>
          <VariantStockCell productId="p1" variantId="v1" sku="CAM-AZUL-M" />
        </tr>
      </tbody>
    </table>,
    { deps: { stockGateway } },
  )
  const load = () => act(() => rendered.store.dispatch(loadVariantStock({ variantId: 'v1' })))
  return { ...rendered, load }
}

describe('VariantStockCell', () => {
  it('antes da consulta mostra carregando, com a célula ocupada', () => {
    setup(createFakeStockGateway())
    const cell = screen.getByRole('cell')
    expect(cell.textContent).toBe('Carregando estoque…')
    expect(cell.getAttribute('aria-busy')).toBe('true')
    expect(cell.getAttribute('data-label')).toBe('Estoque')
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('com saldo mostra a quantidade e o link para a página de estoque', async () => {
    const { load } = setup(
      createFakeStockGateway({ getBalance: okResult({ variantId: 'v1', quantity: 12 }) }),
    )
    await load()
    expect(screen.getByRole('cell').textContent).toBe('12 un.Estoque')
    expect(screen.getByRole('cell').getAttribute('aria-busy')).toBeNull()
    const link = screen.getByRole('link', { name: 'Estoque de CAM-AZUL-M' })
    expect(link.getAttribute('href')).toBe('/produtos/p1/variantes/v1/estoque')
  })

  it('saldo zero é exibido como "0 un."', async () => {
    const { load } = setup(createFakeStockGateway())
    await load()
    expect(screen.getByText('0 un.')).toBeTruthy()
  })

  it('na falha mostra o aviso, o link e tenta de novo só daquela variante', async () => {
    const stockGateway = createFakeStockGateway({ getBalance: failResult('network') })
    const { load, user } = setup(stockGateway)
    await load()
    expect(screen.getByText('Estoque indisponível.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Estoque de CAM-AZUL-M' })).toBeTruthy()
    stockGateway.respond('getBalance', okResult({ variantId: 'v1', quantity: 4 }))
    await user.click(
      screen.getByRole('button', { name: 'Tentar carregar o estoque de CAM-AZUL-M' }),
    )
    await waitFor(() => expect(screen.getByText('4 un.')).toBeTruthy())
    expect(stockGateway.calls.getBalance.map((call) => call.variantId)).toEqual(['v1', 'v1'])
  })
})
