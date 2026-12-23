// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ReportPagination } from './ReportPagination'

afterEach(cleanup)

const LABEL = { one: 'ordem', many: 'ordens' }
const setup = (page: number, count: number, total: number) => {
  const onNavigate = vi.fn()
  render(
    <ReportPagination
      page={page}
      count={count}
      total={total}
      label={LABEL}
      onNavigate={onNavigate}
    />,
  )
  return { onNavigate, user: userEvent.setup() }
}
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement

describe('ReportPagination', () => {
  it('mostra página, total de páginas e total de itens, e navega', async () => {
    const { onNavigate, user } = setup(2, 50, 120)
    expect(screen.getByText('Página 2 de 3 · 120 ordens')).toBeTruthy()
    await user.click(button('Anterior'))
    await user.click(button('Próxima'))
    expect(onNavigate.mock.calls).toEqual([[1], [3]])
  })

  it('desabilita nos limites e usa o singular', () => {
    setup(1, 1, 1)
    expect(screen.getByText('Página 1 de 1 · 1 ordem')).toBeTruthy()
    expect(button('Anterior').disabled).toBe(true)
    expect(button('Próxima').disabled).toBe(true)
  })

  it('não oferece página além do deslocamento máximo', () => {
    setup(201, 50, 1_000_000)
    expect(button('Próxima').disabled).toBe(true)
  })
})
