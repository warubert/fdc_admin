// @vitest-environment jsdom
import { act, cleanup, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import { createFakeTeamGateway, failResult, okResult } from '../application/testing/fakeTeamGateway'
import { ChangeRoleDialog } from './ChangeRoleDialog'
import { CATALOG, renderTeam } from './testing/renderTeam'

afterEach(cleanup)

async function renderDialog(teamGateway = createFakeTeamGateway()) {
  const props = { onClose: vi.fn(), onChanged: vi.fn(), onMemberGone: vi.fn() }
  const rendered = await renderTeam({
    teamGateway,
    ui: <ChangeRoleDialog member={CATALOG} {...props} />,
  })
  return { ...rendered, ...props }
}

const select = () => screen.getByRole<HTMLSelectElement>('combobox', { name: 'Papel' })
const save = () => screen.getByRole<HTMLButtonElement>('button', { name: /Salvar papel|Salvando/ })

describe('ChangeRoleDialog', () => {
  it('oferece os 7 papéis atribuíveis, iniciado no atual', async () => {
    await renderDialog()
    const dialog = screen.getByRole('dialog', { name: 'Alterar papel' })
    expect(dialog.textContent).toContain(CATALOG.email)
    expect(select().value).toBe('catalog_manager')
    expect(
      within(select())
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual([
      'Administrador',
      'Gestor de catálogo',
      'Gestor de materiais',
      'Gestor de estoque',
      'Gestor de compras',
      'Gestor de clientes',
      'Auditor',
    ])
  })

  it('mudar o seletor não envia; salvar sem mudança fecha sem enviar', async () => {
    const { user, teamGateway, onClose, onChanged } = await renderDialog()
    await user.selectOptions(select(), 'auditor')
    await user.selectOptions(select(), 'catalog_manager')
    expect(teamGateway.calls.changeRole).toHaveLength(0)
    await user.click(save())
    expect(teamGateway.calls.changeRole).toHaveLength(0)
    expect(onClose).toHaveBeenCalledOnce()
    expect(onChanged).not.toHaveBeenCalled()
  })

  it('envia uma única vez, com os botões desabilitados', async () => {
    const pending = deferred<Result<void>>()
    const teamGateway = createFakeTeamGateway({ changeRole: () => pending.promise })
    const { user, onChanged, onClose } = await renderDialog(teamGateway)
    await user.selectOptions(select(), 'auditor')
    await user.click(save())
    expect(save().textContent).toBe('Salvando…')
    expect(save().disabled).toBe(true)
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Cancelar' }).disabled).toBe(true)
    await user.click(save())
    await user.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
    await act(async () => pending.resolve(okResult(undefined)))
    expect(teamGateway.calls.changeRole).toEqual([{ userId: 'user-2', role: 'auditor' }])
    expect(onChanged).toHaveBeenCalledExactlyOnceWith('auditor')
  })

  it.each([
    ['forbidden', 'Você não tem permissão para alterar este membro.'],
    ['validation', 'Este papel não pode ser atribuído.'],
    ['unauthorized', 'Não foi possível confirmar sua sessão. Envie novamente.'],
    ['unavailable', 'Serviço temporariamente indisponível. Tente novamente em instantes.'],
    ['network', 'Não foi possível confirmar se a alteração foi feita.'],
  ] as const)('erro %s mantém o diálogo e a escolha', async (kind, text) => {
    const teamGateway = createFakeTeamGateway({ changeRole: failResult(kind) })
    const { user, onChanged, onClose } = await renderDialog(teamGateway)
    await user.selectOptions(select(), 'auditor')
    await user.click(save())
    expect((await screen.findByRole('alert')).textContent).toContain(text)
    expect(select().value).toBe('auditor')
    expect(teamGateway.calls.changeRole).toHaveLength(1)
    expect(onChanged).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('not_found avisa que o membro saiu', async () => {
    const teamGateway = createFakeTeamGateway({ changeRole: failResult('not_found') })
    const { user, onMemberGone } = await renderDialog(teamGateway)
    await user.selectOptions(select(), 'auditor')
    await user.click(save())
    expect(onMemberGone).toHaveBeenCalledOnce()
  })

  it.each(['cancelar', 'escape'])('%s fecha sem enviar', async (how) => {
    const { user, teamGateway, onClose } = await renderDialog()
    await user.selectOptions(select(), 'auditor')
    if (how === 'escape') await user.keyboard('{Escape}')
    else await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClose).toHaveBeenCalledOnce()
    expect(teamGateway.calls.changeRole).toHaveLength(0)
  })
})
