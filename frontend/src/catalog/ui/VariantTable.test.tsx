// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { variant } from '../application/testing/fakeVariantGateway'
import type { PriceAction } from './VariantTable'
import { VariantTable, type VariantTableProps } from './VariantTable'

afterEach(cleanup)

const items = [
  variant({ id: 'v1', sku: 'CAM-AZUL-M' }),
  variant({ id: 'v2', sku: 'CAM-UNICA', options: [], status: 'archived' }),
]

const PRICES: Record<string, string> = { v1: 'R$ 129,90', v2: 'R$ 10,00' }
const renderPrice: VariantTableProps['renderPrice'] = (item) => (
  <td data-label="Preço">{PRICES[item.id]}</td>
)

function table(props: Partial<VariantTableProps> = {}) {
  return render(
    <VariantTable
      items={items}
      canWrite={false}
      renderPrice={renderPrice}
      onEdit={() => {}}
      onArchive={() => {}}
      {...props}
    />,
  )
}

describe('VariantTable', () => {
  it('mostra SKU, opções, preço e estado', () => {
    table()
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers).toEqual(['SKU', 'Opções', 'Preço', 'Estado'])
    const [first, second] = screen.getAllByRole('row').slice(1)
    expect(
      within(first)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['CAM-AZUL-M', 'Tamanho: M · Cor: Azul', 'R$ 129,90', 'Ativa'])
    expect(
      within(second)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['CAM-UNICA', 'Sem opções', 'R$ 10,00', 'Arquivada'])
  })

  it('a célula de preço tem o rótulo "Preço" para o layout empilhado', () => {
    table()
    expect(screen.getByText('R$ 129,90').getAttribute('data-label')).toBe('Preço')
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

  it('sem escrita não há ações', () => {
    table()
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })

  it('texto com marcação aparece como texto', () => {
    table({
      items: [variant({ sku: '<b>X</b>', options: [{ name: '<i>a</i>', value: 'b' }] })],
      renderPrice: () => <td />,
    })
    expect(screen.getByText('<b>X</b>')).toBeTruthy()
    expect(document.querySelector('b, i')).toBeNull()
  })
})

describe('VariantTable — ação de preço', () => {
  const onClick = vi.fn()
  const priceAction = (item: (typeof items)[number]): PriceAction | null =>
    item.id === 'v1' ? { label: 'Alterar preço', onClick: () => onClick(item) } : null

  it('mostra a ação com o SKU no rótulo e chama o callback', async () => {
    table({ canWrite: true, priceAction })
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Alterar preço de CAM-AZUL-M' }))
    expect(onClick).toHaveBeenCalledWith(items[0])
    expect(screen.queryByRole('button', { name: /preço de CAM-UNICA/ })).toBeNull()
  })

  it('usa o rótulo "Definir preço" quando informado', () => {
    table({ canWrite: true, priceAction: () => ({ label: 'Definir preço', onClick: () => {} }) })
    expect(screen.getByRole('button', { name: 'Definir preço de CAM-AZUL-M' })).toBeTruthy()
  })

  it('vem antes de "Editar" e "Arquivar"', () => {
    table({ canWrite: true, priceAction })
    const names = within(screen.getAllByRole('row')[1])
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'))
    expect(names).toEqual([
      'Alterar preço de CAM-AZUL-M',
      'Editar CAM-AZUL-M',
      'Arquivar CAM-AZUL-M',
    ])
  })

  it('sem escrita não há ação de preço', () => {
    table({ canWrite: false, priceAction })
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })
})

describe('VariantTable — coluna Estoque', () => {
  const renderStock: VariantTableProps['renderStock'] = (item) => (
    <td data-label="Estoque">{item.id === 'v1' ? '12 un.' : '0 un.'}</td>
  )

  it('com renderStock mostra a coluna entre Preço e Estado', () => {
    table({ renderStock })
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers).toEqual(['SKU', 'Opções', 'Preço', 'Estoque', 'Estado'])
    const [first] = screen.getAllByRole('row').slice(1)
    expect(
      within(first)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['CAM-AZUL-M', 'Tamanho: M · Cor: Azul', 'R$ 129,90', '12 un.', 'Ativa'])
  })

  it('sem renderStock as colunas atuais ficam inalteradas', () => {
    table()
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers).toEqual(['SKU', 'Opções', 'Preço', 'Estado'])
  })
})

describe('VariantTable — coluna Ficha técnica', () => {
  const renderSpecification: VariantTableProps['renderSpecification'] = (item) => (
    <td data-label="Ficha técnica">{`ficha de ${item.sku}`}</td>
  )

  it('com renderSpecification mostra a coluna depois de Estoque e antes de Estado', () => {
    table({ renderStock: (item) => <td data-label="Estoque">{item.id}</td>, renderSpecification })
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers).toEqual(['SKU', 'Opções', 'Preço', 'Estoque', 'Ficha técnica', 'Estado'])
    const [first] = screen.getAllByRole('row').slice(1)
    expect(
      within(first)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual([
      'CAM-AZUL-M',
      'Tamanho: M · Cor: Azul',
      'R$ 129,90',
      'v1',
      'ficha de CAM-AZUL-M',
      'Ativa',
    ])
  })

  it('sem renderSpecification nenhuma coluna nova aparece (comportamento atual)', () => {
    table()
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers).toEqual(['SKU', 'Opções', 'Preço', 'Estado'])
  })
})

describe('VariantTable — coluna Custo', () => {
  const renderCost: VariantTableProps['renderCost'] = (item) => (
    <td data-label="Custo">{`custo de ${item.sku}`}</td>
  )

  it('com renderCost mostra a coluna depois de Ficha técnica e antes de Estado', () => {
    table({
      renderStock: (item) => <td data-label="Estoque">{item.id}</td>,
      renderSpecification: (item) => <td data-label="Ficha técnica">{`ficha ${item.id}`}</td>,
      renderCost,
    })
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers).toEqual([
      'SKU',
      'Opções',
      'Preço',
      'Estoque',
      'Ficha técnica',
      'Custo',
      'Estado',
    ])
    const [first] = screen.getAllByRole('row').slice(1)
    expect(
      within(first)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual([
      'CAM-AZUL-M',
      'Tamanho: M · Cor: Azul',
      'R$ 129,90',
      'v1',
      'ficha v1',
      'custo de CAM-AZUL-M',
      'Ativa',
    ])
  })

  it('só com renderCost a coluna fica entre Preço e Estado', () => {
    table({ renderCost })
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers).toEqual(['SKU', 'Opções', 'Preço', 'Custo', 'Estado'])
  })

  it('sem renderCost nenhuma coluna nova aparece (comportamento atual)', () => {
    table()
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers).toEqual(['SKU', 'Opções', 'Preço', 'Estado'])
  })
})

describe('VariantTable — coluna Produção', () => {
  const renderProduction: VariantTableProps['renderProduction'] = (item) => (
    <td data-label="Produção">{`produção de ${item.sku}`}</td>
  )

  it('com renderProduction mostra a coluna depois de Custo e antes de Estado', () => {
    table({
      renderStock: (item) => <td data-label="Estoque">{item.id}</td>,
      renderSpecification: (item) => <td data-label="Ficha técnica">{`ficha ${item.id}`}</td>,
      renderCost: (item) => <td data-label="Custo">{`custo ${item.id}`}</td>,
      renderProduction,
    })
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers).toEqual([
      'SKU',
      'Opções',
      'Preço',
      'Estoque',
      'Ficha técnica',
      'Custo',
      'Produção',
      'Estado',
    ])
    const [first] = screen.getAllByRole('row').slice(1)
    expect(
      within(first)
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
        .at(-2),
    ).toBe('produção de CAM-AZUL-M')
  })

  it('só com renderProduction a coluna fica entre Preço e Estado', () => {
    table({ renderProduction })
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers).toEqual(['SKU', 'Opções', 'Preço', 'Produção', 'Estado'])
  })

  it('sem renderProduction nenhuma coluna nova aparece', () => {
    table()
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers).toEqual(['SKU', 'Opções', 'Preço', 'Estado'])
  })
})
