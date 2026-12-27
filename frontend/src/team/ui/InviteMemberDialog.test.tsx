// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import { createFakeTeamGateway, failResult, okResult } from '../application/testing/fakeTeamGateway'
import { InviteMemberDialog } from './InviteMemberDialog'
import { renderTeam } from './testing/renderTeam'

afterEach(cleanup)

async function renderDialog(teamGateway = createFakeTeamGateway()) {
  const props = { onClose: vi.fn(), onInvited: vi.fn() }
  const rendered = await renderTeam({ teamGateway, ui: <InviteMemberDialog {...props} /> })
  return { ...rendered, ...props }
}

const email = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'E-mail' })
const role = () => screen.getByRole<HTMLSelectElement>('combobox', { name: 'Papel' })
const send = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: /Enviar convite|Enviando/ })

async function fill(user: UserEvent) {
  await user.type(email(), ' nova@example.test ')
  await user.selectOptions(role(), 'inventory_manager')
}

const description = (element: HTMLElement) =>
  document.getElementById(element.getAttribute('aria-describedby') ?? '')?.textContent

describe('InviteMemberDialog', () => {
  it('começa sem papel e com o foco no e-mail', async () => {
    await renderDialog()
    expect(screen.getByRole('dialog', { name: 'Convidar membro' })).toBeTruthy()
    expect(role().value).toBe('')
    expect(role().selectedOptions[0].textContent).toBe('Selecione um papel')
    expect(document.activeElement).toBe(email())
    expect(email().type).toBe('email')
  })

  it('campos vazios mostram os erros sem enviar', async () => {
    const { user, teamGateway } = await renderDialog()
    await user.click(send())
    expect(email().getAttribute('aria-invalid')).toBe('true')
    expect(description(email())).toBe('Informe o e-mail.')
    expect(role().getAttribute('aria-invalid')).toBe('true')
    expect(description(role())).toBe('Escolha um papel.')
    expect(teamGateway.calls.invite).toHaveLength(0)
  })

  it('e-mail inválido é indicado', async () => {
    const { user, teamGateway } = await renderDialog()
    await user.type(email(), 'nova@')
    await user.selectOptions(role(), 'auditor')
    await user.click(send())
    expect(description(email())).toBe('Informe um e-mail válido.')
    expect(teamGateway.calls.invite).toHaveLength(0)
  })

  it('envia uma única vez e entrega o e-mail e a expiração', async () => {
    const pending = deferred<Result<{ id: string; expiresAt: number }>>()
    const teamGateway = createFakeTeamGateway({ invite: () => pending.promise })
    const { user, onInvited } = await renderDialog(teamGateway)
    await fill(user)
    await user.click(send())
    expect(send().textContent).toBe('Enviando…')
    expect(send().disabled).toBe(true)
    await user.type(email(), '{Enter}')
    await act(async () => pending.resolve(okResult({ id: 'i1', expiresAt: 42 })))
    expect(teamGateway.calls.invite).toEqual([
      { email: 'nova@example.test', role: 'inventory_manager' },
    ])
    expect(onInvited).toHaveBeenCalledExactlyOnceWith({
      email: 'nova@example.test',
      expiresAt: 42,
    })
  })

  it('409 aparece no campo E-mail mantendo os dados', async () => {
    const teamGateway = createFakeTeamGateway({ invite: failResult('conflict') })
    const { user, onInvited } = await renderDialog(teamGateway)
    await fill(user)
    await user.click(send())
    expect(email().getAttribute('aria-invalid')).toBe('true')
    expect(description(email())).toBe('Esta pessoa já faz parte da equipe.')
    expect(email().value.trim()).toBe('nova@example.test')
    expect(role().value).toBe('inventory_manager')
    expect(document.activeElement).toBe(email())
    expect(onInvited).not.toHaveBeenCalled()
  })

  it.each(['unavailable', 'validation', 'forbidden', 'unauthorized', 'network'] as const)(
    'erro %s mantém os dados',
    async (kind) => {
      const teamGateway = createFakeTeamGateway({ invite: failResult(kind) })
      const { user, onClose } = await renderDialog(teamGateway)
      await fill(user)
      await user.click(send())
      expect((await screen.findByRole('alert')).textContent).toBeTruthy()
      expect(email().value.trim()).toBe('nova@example.test')
      expect(role().value).toBe('inventory_manager')
      expect(teamGateway.calls.invite).toHaveLength(1)
      expect(onClose).not.toHaveBeenCalled()
    },
  )
})
