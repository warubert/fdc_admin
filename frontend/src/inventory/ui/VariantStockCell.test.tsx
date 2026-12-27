// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { variant } from '../../catalog/application/testing/fakeVariantGateway'
import { VariantStockCell } from './VariantStockCell'

afterEach(cleanup)

function setup(stockQuantity: number) {
  render(
    <table>
      <tbody>
        <tr>
          <VariantStockCell productId="p1" variant={variant({ id: 'v1', stockQuantity })} />
        </tr>
      </tbody>
    </table>,
  )
}

describe('VariantStockCell', () => {
  it('mostra o saldo da lista e o link para a página de estoque, sem consultar a API', () => {
    setup(12)
    const cell = screen.getByRole('cell')
    expect(cell.textContent).toBe('12 un.Estoque')
    expect(cell.getAttribute('data-label')).toBe('Estoque')
    const link = screen.getByRole('link', { name: 'Estoque de CAM-AZUL-M' })
    expect(link.getAttribute('href')).toBe('/produtos/p1/variantes/v1/estoque')
  })

  it('saldo zero é exibido como "0 un."', () => {
    setup(0)
    expect(screen.getByText('0 un.')).toBeTruthy()
  })
})
