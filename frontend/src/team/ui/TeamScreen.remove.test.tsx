// @vitest-environment jsdom
import { cleanup, screen, within, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeTeamGateway,
  failResult,
  okResult,
  sequence,
} from '../application/testing/fakeTeamGateway'
import { CATALOG, OWNER, READ, renderTeam, TEAM } from './testing/renderTeam'
import { renderTeamWithTwoStores, switchToBeta } from './testing/twoTeams'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/equipe',
}))

afterEach(cleanup)

const remove = () => screen.findByRole('button', { name: `Remover ${CATALOG.email}` })
const confirm = () => within(screen.getByRole('dialog')).getByRole('button', { name: 'Remover' })
const twoLists = () => createFakeTeamGateway({ list: sequence(okResult(TEAM), okResult([OWNER])) })

describe('TeamScreen: remoção', () => {
  it('oferece a ação só para membros não proprietários e a quem gere', async () => {
    await renderTeam()
    await remove()
    expect(screen.getAllByRole('button', { name: /^Remover / })).toHaveLength(2)
    expect(screen.queryByRole('button', { name: `Remover ${OWNER.email}` })).toBeNull()
    cleanup()
    await renderTeam({ permissions: READ })
    await screen.findByRole('list', { name: 'Membros da equipe' })
    expect(screen.queryByRole('button', { name: /^Remover / })).toBeNull()
  })

  it('sucesso anuncia, recarrega e foca o título', async () => {
    const teamGateway = twoLists()
    const { user } = await renderTeam({ teamGateway })
    await user.click(await remove())
    await user.click(confirm())
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('status').textContent).toBe(`${CATALOG.email} foi removido da equipe.`)
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: `Remover ${CATALOG.email}` })).toBeNull(),
    )
    expect(teamGateway.calls.list).toHaveLength(2)
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }))
  })

  it('403 fecha, avisa e recarrega', async () => {
    const teamGateway = twoLists()
    teamGateway.respond('remove', failResult('forbidden'))
    const { user, gateway } = await renderTeam({ teamGateway })
    await user.click(await remove())
    const before = gateway.calls.getIdentity.length
    await user.click(confirm())
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('status').textContent).toBe(
      `Não foi possível remover ${CATALOG.email}. A lista foi atualizada.`,
    )
    expect(gateway.calls.getIdentity).toHaveLength(before + 1)
    await waitFor(() => expect(teamGateway.calls.list).toHaveLength(2))
  })

  it('troca de loja fecha o diálogo', async () => {
    const teamGateway = createFakeTeamGateway({ list: okResult(TEAM) })
    const { user } = await renderTeamWithTwoStores(teamGateway)
    await user.click(await remove())
    await switchToBeta(user)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(teamGateway.calls.remove).toHaveLength(0)
  })
})
