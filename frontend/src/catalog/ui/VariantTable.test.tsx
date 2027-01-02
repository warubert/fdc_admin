// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { variant } from '../application/testing/fakeVariantGateway'
import { VariantTable, type VariantTableProps } from './VariantTable'

afterEach(cleanup)

const items = [
  variant({ id: 'v1', name: 'Azul M', sku: 'CAM-AZUL-M', price: '99.90', effectivePrice: '99.90' }),
  variant({
    id: 'v2',
    name: 'Única',
    sku: 'CAM-UNICA',
    options: [],
    status: 'archived',
    price: null,
    effectivePrice: '129.90',
  }),
  variant({ id: 'v3', name: 'Sem preço', sku: 'CAM-SP', price: null, effectivePrice: null }),
]

function table(props: Partial<VariantTableProps> = {}) {
  return render(
    <VariantTable
      items={items}
      canWrite={false}
      onEdit={() => {}}
      onArchive={() => {}}
      {...props}
    />,
  )
}

const cells = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent)

describe('VariantTable', () => {
  it('mostra nome, SKU, opções, preço de venda e estado', () => {
    table()
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers).toEqual(['Nome', 'SKU', 'Opções', 'Preço', 'Detalhes', 'Estado'])
    const [first, second, third] = screen.getAllByRole('row').slice(1)
    expect(cells(first)).toEqual([
      'Azul M',
      'CAM-AZUL-M',
      'Tamanho: M · Cor: Azul',
      'R$ 99,90',
      'CustosFotos',
      'Ativa',
    ])
    expect(cells(second)).toEqual([
      'Única',
      'CAM-UNICA',
      'Sem opções',
      'R$ 129,90preço do produto',
      'CustosFotos',
      'Arquivada',
    ])
    expect(cells(third)[3]).toBe('Sem preço')
  })

  it('a célula de preço tem o rótulo "Preço" para o layout empilhado', () => {
    table()
    expect(screen.getByText('R$ 99,90').closest('td')?.getAttribute('data-label')).toBe('Preço')
  })

  it('ações só em variantes ativas e com escrita, com o SKU no rótulo', async () => {
    const onEdit = vi.fn()
    const onArchive = vi.fn()
    table({ canWrite: true, onEdit, onArchive })
    await userEvent.setup().click(screen.getByRole('button', { name: 'Editar CAM-AZUL-M' }))
    await userEvent.setup().click(screen.getByRole('button', { name: 'Arquivar CAM-AZUL-M' }))
    expect(onEdit).toHaveBeenCalledWith(items[0])
    expect(onArchive).toHaveBeenCalledWith(items[0])
    expect(screen.queryByRole('button', { name: 'Editar CAM-UNICA' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Arquivar CAM-UNICA' })).toBeNull()
  })

  it('cada variante tem os links de custos e de fotos, com o SKU no rótulo', () => {
    table()
    const link = screen.getByRole('link', { name: 'Custos de CAM-AZUL-M' })
    expect(link.getAttribute('href')).toBe(`/produtos/${items[0].productId}/variantes/v1/custo`)
    expect(link.closest('td')?.getAttribute('data-label')).toBe('Detalhes')
    expect(screen.getByRole('link', { name: 'Fotos de CAM-AZUL-M' }).getAttribute('href')).toBe(
      `/produtos/${items[0].productId}/variantes/v1/fotos`,
    )
    expect(screen.getByRole('link', { name: 'Custos de CAM-UNICA' })).toBeTruthy()
  })

  it('sem escrita não há ações', () => {
    table()
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })

  it('texto com marcação aparece como texto', () => {
    table({
      items: [
        variant({ name: '<u>N</u>', sku: '<b>X</b>', options: [{ name: '<i>a</i>', value: 'b' }] }),
      ],
    })
    expect(screen.getByText('<b>X</b>')).toBeTruthy()
    expect(screen.getByText('<u>N</u>')).toBeTruthy()
    expect(document.querySelector('b, i, u')).toBeNull()
  })
})

describe('VariantTable — coluna Estoque', () => {
  const renderStock: VariantTableProps['renderStock'] = (item) => (
    <td data-label="Estoque">{item.id === 'v1' ? '12' : '0'}</td>
  )

  it('com renderStock mostra a coluna entre Preço e Estado', () => {
    table({ renderStock })
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers).toEqual(['Nome', 'SKU', 'Opções', 'Preço', 'Estoque', 'Detalhes', 'Estado'])
    expect(cells(screen.getAllByRole('row')[1])).toEqual([
      'Azul M',
      'CAM-AZUL-M',
      'Tamanho: M · Cor: Azul',
      'R$ 99,90',
      '12',
      'CustosFotos',
      'Ativa',
    ])
  })
})

describe('VariantTable — tom da cor', () => {
  it('a bolinha acompanha o nome só nas opções com tom', () => {
    const options = [
      { name: 'Tamanho', value: 'M' },
      { name: 'Cor', value: 'Azul', color: '#1d4e89' },
    ]
    const { container } = table({ items: [variant({ options })] })
    const swatches = container.querySelectorAll<HTMLElement>('[data-tone]')
    expect([...swatches].map((item) => item.dataset.tone)).toEqual(['#1d4e89'])
    expect(swatches[0].getAttribute('aria-hidden')).toBe('true')
    expect(swatches[0].style.backgroundColor).toBe('rgb(29, 78, 137)')
    expect(screen.getByText(/Cor: Azul/)).toBeTruthy()
  })
})
