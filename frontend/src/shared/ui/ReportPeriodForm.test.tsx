// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ReportPeriodForm } from './ReportPeriodForm'

afterEach(cleanup)

const setup = (props: Partial<Parameters<typeof ReportPeriodForm>[0]> = {}) => {
  const onSubmit = vi.fn()
  render(
    <ReportPeriodForm
      from="2026-12-01"
      to="2026-12-31"
      legend="Datas em UTC"
      onSubmit={onSubmit}
      {...props}
    />,
  )
  return { onSubmit, user: userEvent.setup() }
}
const from = () => screen.getByLabelText('De')
const to = () => screen.getByLabelText('Até')
const submit = () => screen.getByRole('button', { name: 'Consultar' })

const expectError = (field: HTMLElement, text: string) => {
  expect(field.getAttribute('aria-invalid')).toBe('true')
  const id = field.getAttribute('aria-describedby')!
  expect(document.getElementById(id)?.textContent).toBe(text)
}

describe('ReportPeriodForm', () => {
  it('mostra a legenda e envia um período válido', async () => {
    const { onSubmit, user } = setup()
    expect(screen.getByText('Datas em UTC')).toBeTruthy()
    fireEvent.change(from(), { target: { value: '2026-11-01' } })
    await user.click(submit())
    expect(onSubmit).toHaveBeenCalledWith('2026-11-01', '2026-12-31')
  })

  it.each([
    ['', '2026-12-31', 'De', 'Informe a data inicial.'],
    ['2026-12-01', '', 'Até', 'Informe a data final.'],
    ['2026-12-31', '2026-12-01', 'Até', 'A data inicial deve ser anterior ou igual à final.'],
    ['2025-01-01', '2026-01-02', 'Até', 'O período pode ter no máximo 366 dias.'],
  ])('de "%s" até "%s": erro no campo %s e nada é enviado', async (start, end, label, text) => {
    const { onSubmit, user } = setup()
    fireEvent.change(from(), { target: { value: start } })
    fireEvent.change(to(), { target: { value: end } })
    await user.click(submit())
    expectError(screen.getByLabelText(label), text)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('recusa uma data que não existe', async () => {
    const { onSubmit, user } = setup({ from: '2026-02-30' })
    await user.click(submit())
    expectError(from(), 'Data inválida.')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('já mostra o erro de um período inválido vindo do endereço', () => {
    setup({ from: '2026-12-31', to: '2026-12-01' })
    expectError(to(), 'A data inicial deve ser anterior ou igual à final.')
  })

  it('mostra o erro da API no topo sem perder os valores', () => {
    setup({ apiError: 'Período inválido para a API.' })
    expect(screen.getByRole('alert').textContent).toBe('Período inválido para a API.')
    expect((from() as HTMLInputElement).value).toBe('2026-12-01')
  })
})
