// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { VariantCostCell } from './VariantCostCell'

afterEach(cleanup)

describe('VariantCostCell', () => {
  it('mostra só o link "Custo de {SKU}" para o custo da variante', () => {
    render(
      <table>
        <tbody>
          <tr>
            <VariantCostCell productId="p1" variantId="v1" sku="CAM-AZUL-M" />
          </tr>
        </tbody>
      </table>,
    )
    const cell = screen.getByRole('cell')
    expect(cell.getAttribute('data-label')).toBe('Custo')
    expect(cell.textContent).toBe('Custo')
    const link = screen.getByRole('link', { name: 'Custo de CAM-AZUL-M' })
    expect(link.getAttribute('href')).toBe('/produtos/p1/variantes/v1/custo')
  })
})
