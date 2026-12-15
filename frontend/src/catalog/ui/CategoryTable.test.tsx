// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { category } from '../application/testing/fakeCategoryGateway'
import type { ParentLabel } from '../domain/categoryHierarchy'
import { CategoryTable } from './CategoryTable'

afterEach(cleanup)

const items = [
  category('camisetas', 'Camisetas', 'roupas'),
  category('roupas', 'Roupas'),
  category('orfa', '<b>Órfã</b>', 'sumiu'),
]
const labels: Record<string, ParentLabel> = {
  camisetas: { kind: 'named', name: 'Roupas' },
  roupas: { kind: 'none' },
  orfa: { kind: 'unknown' },
}

describe('CategoryTable', () => {
  it('mostra nome, slug e categoria pai de cada item', () => {
    render(<CategoryTable items={items} parentLabels={labels} canWrite={false} />)
    const headers = screen.getAllByRole('columnheader').map((cell) => cell.textContent)
    expect(headers).toEqual(['Nome', 'Slug', 'Categoria pai'])
    const rows = screen.getAllByRole('row').slice(1)
    expect(
      within(rows[0])
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['Camisetas', 'camisetas', 'Roupas'])
  })

  it('indica "Sem categoria pai" de forma acessível e pai não identificado', () => {
    render(<CategoryTable items={items} parentLabels={labels} canWrite={false} />)
    const rows = screen.getAllByRole('row').slice(1)
    const semPai = within(rows[1]).getAllByRole('cell')[2]
    expect(semPai.textContent).toContain('—')
    expect(within(semPai).getByText('Sem categoria pai')).toBeTruthy()
    expect(within(rows[2]).getAllByRole('cell')[2].textContent).toBe('Categoria não identificada')
  })

  it('exibe nomes com marcação como texto', () => {
    render(<CategoryTable items={items} parentLabels={labels} canWrite={false} />)
    expect(screen.getByText('<b>Órfã</b>')).toBeTruthy()
    expect(document.querySelector('td b')).toBeNull()
  })

  it('sem escrita, não há coluna nem botões de ação', () => {
    render(<CategoryTable items={items} parentLabels={labels} canWrite={false} />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('com escrita, cada linha tem "Editar X" e "Excluir X"', async () => {
    const user = userEvent.setup()
    const onEdit = vi.fn()
    const onDelete = vi.fn()
    render(
      <CategoryTable
        items={items}
        parentLabels={labels}
        canWrite
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    )
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toContain('Ações')
    await user.click(screen.getByRole('button', { name: 'Editar Roupas' }))
    expect(onEdit).toHaveBeenCalledWith(items[1])
    await user.click(screen.getByRole('button', { name: 'Excluir Camisetas' }))
    expect(onDelete).toHaveBeenCalledWith(items[0])
  })
})
