// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeTeamGateway,
  failResult,
  okResult,
  sequence,
} from '../application/testing/fakeTeamGateway'
import type { TeamMember } from '../domain/team'
import { OWNER, renderTeam, TEAM, teamGatewayWith } from './testing/renderTeam'

afterEach(cleanup)

const list = () => screen.findByRole('list', { name: 'Membros da equipe' })
const items = async () => [...(await list()).children] as HTMLElement[]

describe('TeamScreen', () => {
  it('sem team.read mostra acesso negado sem consultar nem exibir e-mails', async () => {
    const { teamGateway } = await renderTeam({ permissions: ['catalog.products.read'] })
    expect(
      screen.getByRole('heading', { name: 'Você não tem permissão para acessar esta área.' }),
    ).toBeTruthy()
    expect(teamGateway.calls.list).toHaveLength(0)
    expect(document.body.textContent).not.toContain('@example.test')
  })

  it('anuncia o carregamento inicial', async () => {
    const pending = deferred<Result<TeamMember[]>>()
    await renderTeam({ teamGateway: createFakeTeamGateway({ list: () => pending.promise }) })
    expect(screen.getByRole('status').textContent).toBe('Carregando equipe…')
    expect(screen.queryByRole('list', { name: 'Membros da equipe' })).toBeNull()
    pending.resolve(okResult(TEAM))
    await list()
    expect(screen.getByRole('status').textContent).toBe('')
  })

  it('lista na ordem do servidor com papel, proprietário e "(você)"', async () => {
    await renderTeam()
    expect(screen.getByRole('heading', { level: 1, name: 'Equipe' })).toBeTruthy()
    const [owner, catalog, auditor] = await items()
    expect(within(owner).getByText('dona@example.test')).toBeTruthy()
    expect(owner.textContent).toContain('(você)')
    // Selo e papel do proprietário têm o mesmo texto.
    expect(within(owner).getAllByText('Proprietário')).toHaveLength(2)
    expect(within(catalog).getByText('Gestor de catálogo')).toBeTruthy()
    expect(catalog.textContent).not.toContain('(você)')
    expect(within(catalog).queryByText('Proprietário')).toBeNull()
    expect(within(auditor).getByText('Auditor')).toBeTruthy()
  })

  it('expande e recolhe as permissões com os nomes em português', async () => {
    const { user } = await renderTeam()
    await list()
    const toggle = screen.getByRole('button', { name: 'Ver permissões de dona@example.test' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    const name = 'Permissões de dona@example.test'
    expect(screen.queryByRole('list', { name })).toBeNull()

    await user.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    const permissions = screen.getByRole('list', { name })
    expect(toggle.getAttribute('aria-controls')).toBe(permissions.id)
    expect([...permissions.children].map((item) => item.textContent)).toEqual([
      'Ver a equipe',
      'Gerir a equipe',
      'reports.read',
    ])

    await user.click(
      screen.getByRole('button', { name: 'Ocultar permissões de dona@example.test' }),
    )
    expect(screen.queryByRole('list', { name })).toBeNull()
  })

  it('falha mostra alerta e "Tentar novamente" recarrega', async () => {
    const teamGateway = createFakeTeamGateway({
      list: sequence(failResult('unavailable'), okResult(TEAM)),
    })
    const { user } = await renderTeam({ teamGateway })
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Serviço temporariamente indisponível. Tente novamente em instantes.',
    )
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await items()).toHaveLength(3)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('loja só com o proprietário mostra uma linha sem ações de alteração', async () => {
    await renderTeam({ teamGateway: teamGatewayWith([OWNER]) })
    expect(await items()).toHaveLength(1)
    expect(screen.queryByRole('button', { name: /Alterar papel|Remover/ })).toBeNull()
  })

  it('lista vazia mostra o aviso', async () => {
    await renderTeam({ teamGateway: teamGatewayWith([]) })
    expect(await screen.findByText('Nenhum membro encontrado.')).toBeTruthy()
  })
})
