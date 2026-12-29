// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SortableList } from './SortableList'
import { mockSortableRects, moveByKeyboard } from './testing/sortableRects'

const items = [
  { id: 'a', label: 'Alfa', content: <span>Alfa</span> },
  { id: 'b', label: 'Beta', content: <span>Beta</span> },
  { id: 'c', label: 'Gama', content: <span>Gama</span> },
]

beforeEach(() => {
  mockSortableRects()
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function setup(props: { disabled?: boolean } = {}) {
  const onReorder = vi.fn()
  const user = userEvent.setup()
  render(<SortableList label="Itens" items={items} onReorder={onReorder} {...props} />)
  return { user, onReorder }
}

describe('SortableList', () => {
  it('mostra os itens na ordem, com alça focável por item', () => {
    setup()
    const list = screen.getByRole('list', { name: 'Itens' })
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Alfa', 'Beta', 'Gama'])
    const handle = screen.getByRole('button', { name: 'Mover Alfa' })
    handle.focus()
    expect(document.activeElement).toBe(handle)
  })

  it('reordena só com o teclado e entrega a ordem completa, anunciando em português', async () => {
    const { user, onReorder } = setup()
    await moveByKeyboard(user, screen.getByRole('button', { name: 'Mover Alfa' }), 1)
    expect(onReorder).toHaveBeenCalledExactlyOnceWith(['b', 'a', 'c'])
    expect(screen.getByText('Alfa solto na posição 2.')).toBeTruthy()
  })

  it('Esc cancela sem entregar ordem', async () => {
    const { user, onReorder } = setup()
    await moveByKeyboard(user, screen.getByRole('button', { name: 'Mover Alfa' }), 1, '[Escape]')
    expect(onReorder).not.toHaveBeenCalled()
    expect(screen.getByText('Movimento cancelado.')).toBeTruthy()
  })

  it('desabilitada não tem alças', () => {
    setup({ disabled: true })
    expect(screen.queryByRole('button', { name: /Mover/ })).toBeNull()
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })
})
