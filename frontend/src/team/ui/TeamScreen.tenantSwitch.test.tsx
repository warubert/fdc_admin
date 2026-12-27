// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import type { Result } from '../application/ports'
import {
  createFakeTeamGateway,
  member,
  okResult,
  sequence,
} from '../application/testing/fakeTeamGateway'
import type { TeamMember } from '../domain/team'
import { renderTeam } from './testing/renderTeam'
import { renderTeamWithTwoStores, switchToBeta } from './testing/twoTeams'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/equipe',
}))

afterEach(cleanup)

const ALFA = member({ userId: 'a', email: 'alfa@example.test' })
const BETA = member({ userId: 'b', email: 'beta@example.test' })

describe('TeamScreen na troca de loja', () => {
  it('remove a lista anterior e carrega a da nova loja', async () => {
    const teamGateway = createFakeTeamGateway({
      list: sequence(okResult([ALFA]), okResult([BETA])),
    })
    const { user } = await renderTeamWithTwoStores(teamGateway)
    await screen.findByText('alfa@example.test')
    await switchToBeta(user)
    expect(await screen.findByText('beta@example.test')).toBeTruthy()
    expect(screen.queryByText('alfa@example.test')).toBeNull()
    expect(teamGateway.calls.list).toHaveLength(2)
  })

  it('descarta a resposta atrasada da loja anterior', async () => {
    const late = deferred<Result<TeamMember[]>>()
    let calls = 0
    const teamGateway = createFakeTeamGateway({
      list: () => (calls++ === 0 ? late.promise : okResult([BETA])),
    })
    const { user } = await renderTeamWithTwoStores(teamGateway)
    await waitFor(() => expect(teamGateway.calls.list).toHaveLength(1))
    await switchToBeta(user)
    await screen.findByText('beta@example.test')
    await act(async () => late.resolve(okResult([ALFA])))
    expect(screen.queryByText('alfa@example.test')).toBeNull()
  })

  it('não consulta durante a troca', async () => {
    const teamGateway = createFakeTeamGateway({ list: okResult([ALFA]) })
    const { user, gateway } = await renderTeamWithTwoStores(teamGateway)
    await screen.findByText('alfa@example.test')
    const pending = deferred<never>()
    gateway.respond('selectTenant', () => pending.promise)
    await switchToBeta(user)
    expect(screen.queryByText('alfa@example.test')).toBeNull()
    expect(teamGateway.calls.list).toHaveLength(1)
  })

  it('mostra acesso negado se a nova loja não permite ver a equipe', async () => {
    const teamGateway = createFakeTeamGateway({ list: okResult([ALFA]) })
    const { user } = await renderTeamWithTwoStores(teamGateway, [])
    await screen.findByText('alfa@example.test')
    await switchToBeta(user)
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(screen.queryByText('alfa@example.test')).toBeNull()
  })

  it.each([
    ['sessão encerrada', sessionEnded({ reason: 'logout' })],
    ['loja perdida', tenantContextReset({ reason: 'lost' })],
  ])('%s limpa a lista do store', async (_, action) => {
    const { store } = await renderTeam()
    await screen.findByRole('list', { name: 'Membros da equipe' })
    act(() => {
      store.dispatch(action)
    })
    expect(store.getState().team.list.items).toEqual([])
  })
})
