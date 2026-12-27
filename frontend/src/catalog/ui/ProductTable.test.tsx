// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { createFakeObjectUrls } from '../application/testing/fakeVariantPhotoGateway'
import { product } from '../application/testing/fakeProductGateway'
import {
  createFakePhotoGateways,
  entityPhoto,
} from '../../media/application/testing/fakeEntityPhotoGateway'
import { renderWithStore } from '../../test/renderWithStore'
import { ProductTable } from './ProductTable'

afterEach(cleanup)

function renderTable(items: Parameters<typeof ProductTable>[0]['items']) {
  const photoGateways = createFakePhotoGateways()
  const objectUrls = createFakeObjectUrls()
  const rendered = renderWithStore(<ProductTable items={items} />, {
    deps: { photoGateways, objectUrls },
  })
  return { ...rendered, photoGateways, objectUrls }
}

describe('ProductTable', () => {
  it('mostra foto, nome com link, slug, estado e variantes ativas', () => {
    renderTable([
      product({ id: 'p1', status: 'active', activeVariantCount: 3 }),
      product({ id: 'p2', name: 'Bermuda', slug: 'bermuda', status: 'archived' }),
    ])
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers).toEqual(['Foto', 'Nome', 'Slug', 'Estado', 'Variantes ativas'])
    const [first, second] = screen.getAllByRole('row').slice(1)
    const cells = within(first)
      .getAllByRole('cell')
      .map((cell) => cell.textContent)
    expect(cells).toEqual(['Sem foto', 'Camiseta básica', 'camiseta-basica', 'Ativo', '3'])
    expect(within(first).getByRole('link', { name: 'Camiseta básica' }).getAttribute('href')).toBe(
      '/produtos/p1',
    )
    expect(within(second).getAllByRole('cell')[3].textContent).toBe('Arquivado')
  })

  it('sem foto, nada é baixado', () => {
    const { photoGateways } = renderTable([product({ id: 'p1' })])
    expect(photoGateways.product.calls.download).toEqual([])
  })

  it('com foto, mostra a miniatura baixada com o token', async () => {
    const { photoGateways } = renderTable([
      product({ id: 'p1', name: 'Camiseta', photo: entityPhoto() }),
    ])
    const image = await screen.findByRole('img', { name: 'Foto de Camiseta' })
    expect(image.getAttribute('src')).toBe('blob:foto-1')
    expect(photoGateways.product.calls.download).toEqual(['p1'])
  })

  it('nomes com marcação aparecem como texto', () => {
    renderTable([product({ name: '<b>X</b>', slug: '<i>y</i>' })])
    expect(screen.getByRole('link', { name: '<b>X</b>' })).toBeTruthy()
    expect(screen.getByText('<i>y</i>')).toBeTruthy()
    expect(document.querySelector('b')).toBeNull()
  })

  it('desmontar revoga a URL da miniatura', async () => {
    const { unmount, objectUrls } = renderTable([product({ id: 'p1', photo: entityPhoto() })])
    await screen.findByRole('img')
    unmount()
    await waitFor(() => expect(objectUrls.live.size).toBe(0))
  })
})
