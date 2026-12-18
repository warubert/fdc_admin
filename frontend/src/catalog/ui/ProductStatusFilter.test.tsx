// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ProductStatusFilter } from './ProductStatusFilter'

afterEach(cleanup)

describe('ProductStatusFilter', () => {
  it('oferece Todos, Rascunho, Ativo e Arquivado sob o rótulo "Estado"', () => {
    render(<ProductStatusFilter value="active" onChange={() => {}} />)
    const select = screen.getByLabelText('Estado') as HTMLSelectElement
    expect(Array.from(select.options).map((option) => option.textContent)).toEqual([
      'Todos',
      'Rascunho',
      'Ativo',
      'Arquivado',
    ])
    expect(select.selectedOptions[0].textContent).toBe('Ativo')
  })

  it('informa o estado escolhido ou null para "Todos"', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<ProductStatusFilter value={null} onChange={onChange} disabled={false} />)
    await user.selectOptions(screen.getByLabelText('Estado'), 'Arquivado')
    expect(onChange).toHaveBeenLastCalledWith('archived')
    cleanup()
    render(<ProductStatusFilter value="draft" onChange={onChange} />)
    await user.selectOptions(screen.getByLabelText('Estado'), 'Todos')
    expect(onChange).toHaveBeenLastCalledWith(null)
  })
})
