// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { product } from '../application/testing/fakeProductGateway'
import { ProductTable } from './ProductTable'

afterEach(cleanup)

describe('ProductTable', () => {
  it('mostra nome com link, slug, estado e variantes ativas', () => {
    render(
      <ProductTable
        items={[
          product({ id: 'p1', status: 'active', activeVariantCount: 3 }),
          product({ id: 'p2', name: 'Bermuda', slug: 'bermuda', status: 'archived' }),
        ]}
      />,
    )
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers).toEqual(['Nome', 'Slug', 'Estado', 'Variantes ativas'])
    const [first, second] = screen.getAllByRole('row').slice(1)
    const cells = within(first)
      .getAllByRole('cell')
      .map((cell) => cell.textContent)
    expect(cells).toEqual(['Camiseta básica', 'camiseta-basica', 'Ativo', '3'])
    expect(within(first).getByRole('link', { name: 'Camiseta básica' }).getAttribute('href')).toBe(
      '/produtos/p1',
    )
    expect(within(second).getAllByRole('cell')[2].textContent).toBe('Arquivado')
  })

  it('nomes com marcação aparecem como texto', () => {
    render(<ProductTable items={[product({ name: '<b>X</b>', slug: '<i>y</i>' })]} />)
    expect(screen.getByRole('link', { name: '<b>X</b>' })).toBeTruthy()
    expect(screen.getByText('<i>y</i>')).toBeTruthy()
    expect(document.querySelector('b')).toBeNull()
  })
})
