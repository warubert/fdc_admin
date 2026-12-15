// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CategoryPagination } from './CategoryPagination'

afterEach(cleanup)

const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement

describe('CategoryPagination', () => {
  it('mostra a página atual', () => {
    render(<CategoryPagination page={3} itemCount={25} loading={false} onNavigate={() => {}} />)
    expect(screen.getByText('Página 3')).toBeTruthy()
  })

  it('desabilita "Página anterior" na primeira página', () => {
    render(<CategoryPagination page={1} itemCount={25} loading={false} onNavigate={() => {}} />)
    expect(button('Página anterior').disabled).toBe(true)
    expect(button('Próxima página').disabled).toBe(false)
  })

  it('desabilita "Próxima página" quando a página tem menos de 25 itens', () => {
    render(<CategoryPagination page={2} itemCount={24} loading={false} onNavigate={() => {}} />)
    expect(button('Próxima página').disabled).toBe(true)
    expect(button('Página anterior').disabled).toBe(false)
  })

  it('desabilita os dois durante o carregamento', () => {
    render(<CategoryPagination page={2} itemCount={25} loading onNavigate={() => {}} />)
    expect(button('Página anterior').disabled).toBe(true)
    expect(button('Próxima página').disabled).toBe(true)
  })

  it('navega para a página anterior e para a próxima', async () => {
    const user = userEvent.setup()
    const onNavigate = vi.fn()
    render(<CategoryPagination page={2} itemCount={25} loading={false} onNavigate={onNavigate} />)
    await user.click(button('Próxima página'))
    await user.click(button('Página anterior'))
    expect(onNavigate.mock.calls).toEqual([[3], [1]])
  })
})
