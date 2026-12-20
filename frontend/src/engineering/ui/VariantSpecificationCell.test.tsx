// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { VariantSpecificationCell } from './VariantSpecificationCell'

afterEach(cleanup)

describe('VariantSpecificationCell', () => {
  it('mostra só o link "Ficha técnica" para a ficha da variante', () => {
    render(
      <table>
        <tbody>
          <tr>
            <VariantSpecificationCell productId="p1" variantId="v1" sku="CAM-AZUL-M" />
          </tr>
        </tbody>
      </table>,
    )
    const cell = screen.getByRole('cell')
    expect(cell.getAttribute('data-label')).toBe('Ficha técnica')
    expect(cell.textContent).toBe('Ficha técnica')
    const link = screen.getByRole('link', { name: 'Ficha técnica de CAM-AZUL-M' })
    expect(link.getAttribute('href')).toBe('/produtos/p1/variantes/v1/ficha-tecnica')
  })
})
