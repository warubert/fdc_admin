// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  createFakeIdentityGateway,
  ok,
} from '../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../identity/application/thunks'
import { renderWithStore } from '../../test/renderWithStore'
import { createFakeTeamGateway, failResult } from '../application/testing/fakeTeamGateway'
import { TeamScreen } from './TeamScreen'
import { activeIdentity, READ, READ_MANAGE, renderTeam } from './testing/renderTeam'

afterEach(cleanup)

const actions = () => screen.queryAllByRole('button', { name: /Convidar|Alterar papel|Remover/ })

async function renderAfterForbidden(permissions: string[]) {
  const gateway = createFakeIdentityGateway({ getIdentity: ok(activeIdentity(READ_MANAGE)) })
  const teamGateway = createFakeTeamGateway({ list: failResult('forbidden') })
  const rendered = renderWithStore(<></>, { deps: { gateway, teamGateway } })
  await rendered.store.dispatch(login({ email: 'a@b.c', password: 'x' }))
  await waitFor(() => expect(rendered.store.getState().identity.identity).not.toBeNull())
  // A próxima leitura da identidade já traz o acesso reduzido.
  gateway.respond('getIdentity', ok(activeIdentity(permissions)))
  rendered.rerender(<TeamScreen />)
  return { ...rendered, gateway, teamGateway }
}

describe('TeamScreen para quem só lê', () => {
  it('mostra a lista sem convidar, alterar papel ou remover', async () => {
    await renderTeam({ permissions: READ })
    await screen.findByRole('list', { name: 'Membros da equipe' })
    expect(actions()).toHaveLength(0)
  })

  it('403 na lista que retira team.read leva ao acesso negado sem e-mails', async () => {
    await renderAfterForbidden([])
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(document.body.textContent).not.toContain('@example.test')
  })

  it('403 na lista que retira só team.manage esconde as ações', async () => {
    await renderAfterForbidden(READ)
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Você não tem permissão para ver a equipe desta loja.',
    )
    await waitFor(() => expect(actions()).toHaveLength(0))
  })
})
