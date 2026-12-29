// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PublicationPanel, type PublicationPanelProps } from './PublicationPanel'

afterEach(cleanup)

const actions = () => ({
  onPublish: vi.fn(),
  onSchedule: vi.fn(),
  onUnpublish: vi.fn(),
  onDelete: vi.fn(),
})

const show = (props: Partial<PublicationPanelProps> = {}) =>
  render(
    <PublicationPanel
      status="draft"
      timeZone="America/Sao_Paulo"
      canManage
      {...actions()}
      {...props}
    />,
  )

const buttons = () => screen.queryAllByRole('button').map((button) => button.textContent)

describe('PublicationPanel', () => {
  it('rascunho: publicar, agendar e excluir', async () => {
    const onPublish = vi.fn()
    show({ onPublish, isLive: false })
    expect(screen.getByText('Situação: Rascunho')).toBeTruthy()
    expect(screen.getByText('Fora do ar')).toBeTruthy()
    expect(buttons()).toEqual(['Publicar', 'Agendar…', 'Excluir…'])
    await userEvent.setup().click(screen.getByRole('button', { name: 'Publicar' }))
    expect(onPublish).toHaveBeenCalledOnce()
  })

  it('publicada: datas no fuso, alterações e retirada', () => {
    show({
      status: 'published',
      isLive: true,
      publishedAt: 1_798_511_878,
      unpublished: true,
    })
    expect(screen.getByText('Situação: Publicada')).toBeTruthy()
    expect(screen.getByText('No ar')).toBeTruthy()
    expect(screen.getByText('Publicada em 28/12/2026, 23:37')).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('Alterações não publicadas')
    expect(buttons()).toEqual(['Publicar alterações', 'Agendar…', 'Retirar da vitrine…'])
  })

  it('publicada sem alterações não oferece publicar; agendada mostra a janela', () => {
    show({
      status: 'scheduled',
      scheduledStartAt: 1_798_511_878,
      scheduledEndAt: 1_798_598_278,
    })
    expect(screen.getByText('Situação: Agendada')).toBeTruthy()
    expect(screen.getByText('Agendada de 28/12/2026, 23:37 até 29/12/2026, 23:37')).toBeTruthy()
    cleanup()
    show({ status: 'published' })
    expect(buttons()).toEqual(['Agendar…', 'Retirar da vitrine…'])
    cleanup()
    show({ status: 'scheduled', scheduledStartAt: 1_798_511_878, unpublishedAt: 1_798_511_878 })
    expect(screen.getByText('Agendada a partir de 28/12/2026, 23:37')).toBeTruthy()
    expect(screen.getByText('Retirada em 28/12/2026, 23:37')).toBeTruthy()
  })

  it('bloqueio explica e desabilita publicar e agendar', () => {
    show({ blockedReason: 'Envie uma imagem para publicar ou agendar.' })
    expect(screen.getByRole('button', { name: 'Publicar' })).toHaveProperty('disabled', true)
    expect(screen.getByRole('button', { name: 'Agendar…' })).toHaveProperty('disabled', true)
    expect(screen.getByText('Envie uma imagem para publicar ou agendar.')).toBeTruthy()
  })

  it('sem permissão não há botões', () => {
    show({ canManage: false })
    expect(buttons()).toEqual([])
  })
})
