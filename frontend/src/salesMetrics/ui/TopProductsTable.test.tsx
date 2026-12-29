// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { salesMetrics } from '../application/testing/fakeSalesMetricsGateway'
import { TopProductsTable } from './TopProductsTable'

afterEach(cleanup)

const products = salesMetrics().topProducts
const ID = products[0].productId

const rows = () =>
  within(screen.getByRole('table', { name: 'Produtos mais vendidos' }))
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    )

describe('TopProductsTable', () => {
  it('ordem do servidor, unidades e valor dos itens, sem custo nem margem', () => {
    render(<TopProductsTable products={products} canReadProducts />)
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Produto',
      'Unidades',
      'Valor dos itens',
    ])
    expect(rows()).toEqual([
      ['Camiseta', '5', 'R$ 250,00'],
      ['Boné antigo', '2', 'R$ 80,00'],
    ])
    expect(document.body.textContent).not.toMatch(/custo|margem/i)
  })

  it('liga ao produto só com identificador e permissão de ler o catálogo', () => {
    render(<TopProductsTable products={products} canReadProducts />)
    expect(screen.getByRole('link', { name: 'Camiseta' }).getAttribute('href')).toBe(
      `/produtos/${ID}`,
    )
    expect(screen.queryByRole('link', { name: 'Boné antigo' })).toBeNull()
    cleanup()
    render(<TopProductsTable products={products} canReadProducts={false} />)
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('nomes repetidos ficam em linhas separadas', () => {
    render(
      <TopProductsTable
        products={[products[0], { ...products[1], productName: 'Camiseta' }]}
        canReadProducts={false}
      />,
    )
    expect(rows()).toHaveLength(2)
  })

  it('sem itens', () => {
    render(<TopProductsTable products={[]} canReadProducts />)
    expect(screen.getByText('Nenhum produto vendido no período.')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })
})
