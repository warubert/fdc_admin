// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ListPagination, type ListPaginationProps } from './ListPagination'

afterEach(cleanup)

const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement

function renderPagination(props: Partial<ListPaginationProps> = {}) {
  return render(
    <ListPagination
      label="Paginação dos produtos"
      page={2}
      itemCount={25}
      pageSize={25}
      loading={false}
      onNavigate={() => {}}
      {...props}
    />,
  )
}

describe('ListPagination', () => {
  it('mostra a página atual numa navegação rotulada', () => {
    renderPagination({ page: 3 })
    expect(screen.getByRole('navigation', { name: 'Paginação dos produtos' })).toBeTruthy()
    expect(screen.getByText('Página 3')).toBeTruthy()
  })

  it('desabilita "Página anterior" na primeira página', () => {
    renderPagination({ page: 1 })
    expect(button('Página anterior').disabled).toBe(true)
    expect(button('Próxima página').disabled).toBe(false)
  })

  it('desabilita "Próxima página" com página incompleta', () => {
    renderPagination({ itemCount: 24 })
    expect(button('Próxima página').disabled).toBe(true)
  })

  it('desabilita "Próxima página" na última página permitida pelo limite', () => {
    renderPagination({ page: 401 })
    expect(button('Próxima página').disabled).toBe(true)
    cleanup()
    renderPagination({ page: 400 })
    expect(button('Próxima página').disabled).toBe(false)
  })

  it('desabilita tudo durante o carregamento', () => {
    renderPagination({ loading: true })
    expect(button('Página anterior').disabled).toBe(true)
    expect(button('Próxima página').disabled).toBe(true)
  })

  it('navega para a anterior e para a próxima', async () => {
    const user = userEvent.setup()
    const onNavigate = vi.fn()
    renderPagination({ onNavigate })
    await user.click(button('Próxima página'))
    await user.click(button('Página anterior'))
    expect(onNavigate.mock.calls).toEqual([[3], [1]])
  })
})
