// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import { createFakeTeamGateway, failResult, okResult } from '../application/testing/fakeTeamGateway'
import { RemoveMemberDialog } from './RemoveMemberDialog'
import { CATALOG, renderTeam } from './testing/renderTeam'

afterEach(cleanup)

async function renderDialog(teamGateway = createFakeTeamGateway()) {
  const props = { onClose: vi.fn(), onRemoved: vi.fn(), onRefused: vi.fn() }
  const rendered = await renderTeam({
    teamGateway,
    ui: <RemoveMemberDialog member={CATALOG} {...props} />,
  })
  return { ...rendered, ...props }
}

const confirm = () => screen.getByRole<HTMLButtonElement>('button', { name: /^Remov/ })

describe('RemoveMemberDialog', () => {
  it('cita o e-mail e as consequências, com o foco em Cancelar', async () => {
    await renderDialog()
    const dialog = screen.getByRole('dialog', { name: 'Remover membro' })
    expect(dialog.textContent).toContain(
      `${CATALOG.email} perde o acesso a esta loja imediatamente. Para voltar, será preciso um novo convite.`,
    )
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancelar' }))
  })

  it('Cancelar não envia', async () => {
    const { user, teamGateway, onClose } = await renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClose).toHaveBeenCalledOnce()
    expect(teamGateway.calls.remove).toHaveLength(0)
  })

  it('envia uma única vez e avisa o sucesso', async () => {
    const pending = deferred<Result<void>>()
    const teamGateway = createFakeTeamGateway({ remove: () => pending.promise })
    const { user, onRemoved, onClose } = await renderDialog(teamGateway)
    await user.click(confirm())
    expect(confirm().textContent).toBe('Removendo…')
    expect(confirm().disabled).toBe(true)
    await user.click(confirm())
    await user.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
    await act(async () => pending.resolve(okResult(undefined)))
    expect(teamGateway.calls.remove).toEqual(['user-2'])
    expect(onRemoved).toHaveBeenCalledOnce()
  })

  it('403 chama o callback de recusa', async () => {
    const teamGateway = createFakeTeamGateway({ remove: failResult('forbidden') })
    const { user, onRefused, onRemoved } = await renderDialog(teamGateway)
    await user.click(confirm())
    expect(onRefused).toHaveBeenCalledOnce()
    expect(onRemoved).not.toHaveBeenCalled()
  })

  it.each([
    ['unauthorized', 'Não foi possível confirmar sua sessão. Envie novamente.'],
    ['unavailable', 'Serviço temporariamente indisponível. Tente novamente em instantes.'],
    ['network', 'Não foi possível confirmar se a alteração foi feita.'],
    ['unexpected', 'Não foi possível confirmar se a alteração foi feita.'],
  ] as const)('erro %s mantém o diálogo, sem reenvio', async (kind, text) => {
    const teamGateway = createFakeTeamGateway({ remove: failResult(kind) })
    const { user, onClose, onRefused, onRemoved } = await renderDialog(teamGateway)
    await user.click(confirm())
    expect((await screen.findByRole('alert')).textContent).toContain(text)
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(teamGateway.calls.remove).toHaveLength(1)
    expect(onClose).not.toHaveBeenCalled()
    expect(onRefused).not.toHaveBeenCalled()
    expect(onRemoved).not.toHaveBeenCalled()
  })
})
