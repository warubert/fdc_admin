// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createFakeTeamGateway, okResult } from '../application/testing/fakeTeamGateway'
import { formatExpiry } from '../domain/invitation'
import { READ, renderTeam, TEAM } from './testing/renderTeam'
import { renderTeamWithTwoStores, switchToBeta } from './testing/twoTeams'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/equipe',
}))

afterEach(cleanup)

const invite = () => screen.findByRole('button', { name: 'Convidar membro' })

describe('TeamScreen: convite', () => {
  it('só oferece o convite a quem gere a equipe', async () => {
    await renderTeam({ permissions: READ })
    await screen.findByRole('list', { name: 'Membros da equipe' })
    expect(screen.queryByRole('button', { name: 'Convidar membro' })).toBeNull()
  })

  it('sucesso fecha e anuncia a validade sem recarregar a lista', async () => {
    const teamGateway = createFakeTeamGateway({
      list: okResult(TEAM),
      invite: okResult({ id: 'i1', expiresAt: 1_800_000_000 }),
    })
    const { user } = await renderTeam({ teamGateway })
    await user.click(await invite())
    await user.type(screen.getByRole('textbox', { name: 'E-mail' }), 'nova@example.test')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Papel' }), 'auditor')
    await user.click(screen.getByRole('button', { name: 'Enviar convite' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('status').textContent).toBe(
      `Convite enviado para nova@example.test. Ele vale até ${formatExpiry(1_800_000_000)}.`,
    )
    expect(teamGateway.calls.list).toHaveLength(1)
  })

  it('troca de loja fecha o diálogo', async () => {
    const teamGateway = createFakeTeamGateway({ list: okResult(TEAM) })
    const { user } = await renderTeamWithTwoStores(teamGateway)
    await user.click(await invite())
    await switchToBeta(user)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})
