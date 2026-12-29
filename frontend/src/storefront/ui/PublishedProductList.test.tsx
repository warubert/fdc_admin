// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { publishedProduct } from '../application/testing/fakeStorefrontGateway'
import { PublishedProductList } from './PublishedProductList'

beforeEach(() => vi.stubEnv('TZ', 'America/Sao_Paulo'))
afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

const cells = (name: string) =>
  within(screen.getByRole('row', { name: new RegExp(name) }))
    .getAllByRole('cell')
    .map((cell) => cell.textContent)

describe('PublishedProductList', () => {
  it('mostra nome com link, estado, visibilidade e data', () => {
    render(
      <PublishedProductList
        items={[
          publishedProduct({ productId: 'p1', name: 'Camiseta' }),
          publishedProduct({
            productId: 'p2',
            name: 'Caneca',
            catalogStatus: 'archived',
            visible: false,
          }),
          publishedProduct({
            productId: 'p3',
            name: 'Quadro',
            catalogStatus: 'draft',
            visible: false,
          }),
        ]}
      />,
    )
    expect(screen.getByRole('link', { name: 'Camiseta' }).getAttribute('href')).toBe('/produtos/p1')
    expect(cells('Camiseta')).toEqual(['Camiseta', 'Ativo', 'Visível', '28/12/2026, 23:37'])
    expect(cells('Caneca')).toEqual(['Caneca', 'Arquivado', 'Oculto', '28/12/2026, 23:37'])
    expect(cells('Quadro')[1]).toBe('Rascunho')
  })
})
