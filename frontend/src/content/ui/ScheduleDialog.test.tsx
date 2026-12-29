// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ScheduleDialog, type ScheduleDialogProps } from './ScheduleDialog'

afterEach(cleanup)

const NOW = Date.UTC(2026, 11, 29, 12)

function show(props: Partial<ScheduleDialogProps> = {}) {
  const onSchedule = vi.fn().mockResolvedValue(null)
  render(
    <ScheduleDialog
      timeZone="America/Sao_Paulo"
      now={() => NOW}
      onSchedule={onSchedule}
      onClose={() => {}}
      {...props}
    />,
  )
  return { onSchedule, user: userEvent.setup() }
}

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })

describe('ScheduleDialog', () => {
  it('mostra o fuso e os erros de cada campo', async () => {
    const { user, onSchedule } = show()
    expect(screen.getByText('Horários no fuso Brasília (America/Sao_Paulo).')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Agendar' }))
    expect(screen.getByText('Informe o início.')).toBeTruthy()
    fill('Início', '2026-12-30T10:00')
    fill('Fim (opcional)', '2026-12-30T09:00')
    await user.click(screen.getByRole('button', { name: 'Agendar' }))
    expect(screen.getByText('O fim deve ser depois do início.')).toBeTruthy()
    fill('Início', '2026-12-01T10:00')
    fill('Fim (opcional)', '2026-12-02T10:00')
    await user.click(screen.getByRole('button', { name: 'Agendar' }))
    expect(screen.getByText('O fim deve ser no futuro.')).toBeTruthy()
    expect(onSchedule).not.toHaveBeenCalled()
  })

  it('envia os segundos UTC e mostra a recusa do servidor', async () => {
    const onSchedule = vi.fn().mockResolvedValue('Recusado.')
    const { user } = show({ onSchedule })
    fill('Início', '2026-12-30T10:00')
    await user.click(screen.getByRole('button', { name: 'Agendar' }))
    expect(onSchedule).toHaveBeenCalledWith({
      startsAt: Date.UTC(2026, 11, 30, 13) / 1000,
      endsAt: null,
    })
    expect(screen.getByRole('alert').textContent).toBe('Recusado.')
  })

  it('aguarda o fuso da loja', () => {
    show({ loadingTimeZone: true })
    expect(screen.getByText('Carregando o fuso da loja…')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Agendar' })).toHaveProperty('disabled', true)
  })
})
