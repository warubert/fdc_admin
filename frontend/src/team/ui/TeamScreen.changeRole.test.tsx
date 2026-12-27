// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeTeamGateway,
  failResult,
  okResult,
  sequence,
} from '../application/testing/fakeTeamGateway'
import { CATALOG, OWNER, renderTeam, TEAM, teamGatewayWith } from './testing/renderTeam'
import { renderTeamWithTwoStores, switchToBeta } from './testing/twoTeams'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/equipe',
}))

afterEach(cleanup)

const change = () => screen.findByRole('button', { name: `Alterar papel de ${CATALOG.email}` })
const pick = () => screen.getByRole('combobox', { name: 'Papel' })
const save = () => screen.getByRole('button', { name: 'Salvar papel' })

describe('TeamScreen: troca de papel', () => {
  it('oferece a ação só para membros não proprietários', async () => {
    await renderTeam()
    await change()
    expect(screen.getAllByRole('button', { name: /^Alterar papel de/ })).toHaveLength(2)
    expect(screen.queryByRole('button', { name: `Alterar papel de ${OWNER.email}` })).toBeNull()
  })

  it('sucesso fecha, anuncia e recarrega a lista', async () => {
    const teamGateway = createFakeTeamGateway({
      list: sequence(okResult(TEAM), okResult([OWNER, { ...CATALOG, role: 'auditor' as const }])),
    })
    const { user } = await renderTeam({ teamGateway })
    await user.click(await change())
    await user.selectOptions(pick(), 'auditor')
    await user.click(save())
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('status').textContent).toBe(
      `Papel de ${CATALOG.email} alterado para Auditor.`,
    )
    await waitFor(() => expect(screen.getAllByText('Auditor')).toHaveLength(1))
    expect(teamGateway.calls.list).toHaveLength(2)
  })

  it('not_found fecha, avisa e recarrega', async () => {
    const teamGateway = createFakeTeamGateway({
      list: sequence(okResult(TEAM), okResult([OWNER])),
      changeRole: failResult('not_found'),
    })
    const { user } = await renderTeam({ teamGateway })
    await user.click(await change())
    await user.selectOptions(pick(), 'auditor')
    await user.click(save())
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('status').textContent).toBe('Este membro não faz mais parte da equipe.')
    await waitFor(() => expect(screen.queryByText(CATALOG.email)).toBeNull())
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }))
  })

  it('403 que retira a gestão mantém o diálogo com a mensagem, sem permitir envio', async () => {
    const teamGateway = teamGatewayWith()
    teamGateway.respond('changeRole', failResult('forbidden'))
    const { user, gateway } = await renderTeam({ teamGateway })
    await user.click(await change())
    gateway.respond('getIdentity', {
      ok: true,
      value: (await import('./testing/renderTeam')).activeIdentity(['team.read']),
    })
    await user.selectOptions(pick(), 'auditor')
    await user.click(save())
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Você não tem permissão para alterar este membro.',
    )
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Alterar papel/ })).toBeNull())
    expect((save() as HTMLButtonElement).disabled).toBe(true)
  })

  it('troca de loja com o diálogo aberto fecha e descarta a resposta', async () => {
    const pending = deferred<Result<void>>()
    const teamGateway = createFakeTeamGateway({
      list: okResult(TEAM),
      changeRole: () => pending.promise,
    })
    const { user } = await renderTeamWithTwoStores(teamGateway)
    await user.click(await change())
    await user.selectOptions(pick(), 'auditor')
    await user.click(save())
    await switchToBeta(user)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await act(async () => pending.resolve(okResult(undefined)))
    expect(screen.queryByText(/alterado para/)).toBeNull()
  })
})
