// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { variant } from '../application/testing/fakeVariantGateway'
import { VariantTable } from './VariantTable'

afterEach(cleanup)

const items = [
  variant({ id: 'v1', sku: 'CAM-AZUL-M' }),
  variant({ id: 'v2', sku: 'CAM-UNICA', options: [], status: 'archived' }),
]

describe('VariantTable', () => {
  it('mostra SKU, opções e estado', () => {
    render(<VariantTable items={items} canWrite={false} onEdit={() => {}} onArchive={() => {}} />)
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers).toEqual(['SKU', 'Opções', 'Estado'])
    const [first, second] = screen.getAllByRole('row').slice(1)
    expect(
      within(first)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['CAM-AZUL-M', 'Tamanho: M · Cor: Azul', 'Ativa'])
    expect(
      within(second)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['CAM-UNICA', 'Sem opções', 'Arquivada'])
  })

  it('ações só em variantes ativas e com escrita, com o SKU no rótulo', async () => {
    const onEdit = vi.fn()
    const onArchive = vi.fn()
    render(<VariantTable items={items} canWrite onEdit={onEdit} onArchive={onArchive} />)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Editar CAM-AZUL-M' }))
    await userEvent.setup().click(screen.getByRole('button', { name: 'Arquivar CAM-AZUL-M' }))
    expect(onEdit).toHaveBeenCalledWith(items[0])
    expect(onArchive).toHaveBeenCalledWith(items[0])
    expect(screen.queryByRole('button', { name: 'Editar CAM-UNICA' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Arquivar CAM-UNICA' })).toBeNull()
  })

  it('sem escrita não há ações', () => {
    render(<VariantTable items={items} canWrite={false} onEdit={() => {}} onArchive={() => {}} />)
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })

  it('texto com marcação aparece como texto', () => {
    render(
      <VariantTable
        items={[variant({ sku: '<b>X</b>', options: [{ name: '<i>a</i>', value: 'b' }] })]}
        canWrite={false}
        onEdit={() => {}}
        onArchive={() => {}}
      />,
    )
    expect(screen.getByText('<b>X</b>')).toBeTruthy()
    expect(document.querySelector('b, i')).toBeNull()
  })
})
