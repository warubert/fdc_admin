// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  category,
  createFakeCategoryGateway,
  failResult,
  okResult,
} from '../application/testing/fakeCategoryGateway'
import { ok } from '../../identity/application/testing/fakeIdentityGateway'
import { activeIdentity, READ, renderCategories, resetNavigation } from './testing/renderCategories'

const navigation = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  usePathname: () => '/categorias',
}))

beforeEach(() => resetNavigation(navigation))
afterEach(cleanup)

const list = okResult([category('roupas', 'Roupas'), category('calcados', 'Calçados')])

describe('CategoriesScreen — somente leitura', () => {
  it('sem permissão de escrita não mostra criar, editar nem excluir', async () => {
    await renderCategories({
      permissions: READ,
      categoryGateway: createFakeCategoryGateway({ list }),
    })
    await screen.findByRole('cell', { name: 'Roupas' })
    expect(screen.queryByRole('button', { name: 'Nova categoria' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Editar / })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Excluir / })).toBeNull()
    expect(screen.queryByRole('columnheader', { name: 'Ações' })).toBeNull()
  })

  it('403 numa ação permitida pela interface avisa, mantém os dados e recarrega permissões', async () => {
    const categoryGateway = createFakeCategoryGateway({ list, create: failResult('forbidden') })
    const { user, gateway } = await renderCategories({ categoryGateway })
    await screen.findByRole('cell', { name: 'Roupas' })
    const identityLoads = gateway.calls.getIdentity.length

    await user.click(screen.getByRole('button', { name: 'Nova categoria' }))
    await user.type(screen.getByRole('textbox', { name: /Nome/ }), 'Camisetas')
    await user.click(screen.getByRole('button', { name: 'Criar categoria' }))

    expect(await screen.findByText('Você não tem permissão para esta ação.')).toBeTruthy()
    expect((screen.getByRole('textbox', { name: /Nome/ }) as HTMLInputElement).value).toBe(
      'Camisetas',
    )
    await waitFor(() => expect(gateway.calls.getIdentity.length).toBe(identityLoads + 1))
    expect(screen.getByRole('cell', { name: 'Roupas' })).toBeTruthy()
  })

  it('403 que retira a escrita mantém o formulário aberto com a mensagem e os dados', async () => {
    const categoryGateway = createFakeCategoryGateway({ list, create: failResult('forbidden') })
    const { user, gateway, store } = await renderCategories({ categoryGateway })
    await screen.findByRole('cell', { name: 'Roupas' })
    await user.click(screen.getByRole('button', { name: 'Nova categoria' }))
    await user.type(screen.getByRole('textbox', { name: /Nome/ }), 'Camisetas')
    gateway.respond('getIdentity', ok(activeIdentity(READ)))
    await user.click(screen.getByRole('button', { name: 'Criar categoria' }))

    await waitFor(() =>
      expect(store.getState().identity.identity?.memberships[0].permissions).toEqual(READ),
    )
    expect(screen.getByRole('dialog', { name: 'Nova categoria' })).toBeTruthy()
    expect(screen.getByText('Você não tem permissão para esta ação.')).toBeTruthy()
    expect((screen.getByRole('textbox', { name: /Nome/ }) as HTMLInputElement).value).toBe(
      'Camisetas',
    )
    expect(screen.queryByRole('button', { name: /^Editar / })).toBeNull()
    expect(
      (screen.getByRole('button', { name: 'Criar categoria' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    expect((screen.getByRole('button', { name: 'Cancelar' }) as HTMLButtonElement).disabled).toBe(
      false,
    )
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancelar' })),
    )
  })

  it('403 que retira a escrita mantém a confirmação de exclusão aberta com a mensagem', async () => {
    const categoryGateway = createFakeCategoryGateway({ list, remove: failResult('forbidden') })
    const { user, gateway, store } = await renderCategories({ categoryGateway })
    await user.click(await screen.findByRole('button', { name: 'Excluir Roupas' }))
    gateway.respond('getIdentity', ok(activeIdentity(READ)))
    await user.click(screen.getByRole('button', { name: 'Excluir categoria' }))

    await waitFor(() =>
      expect(store.getState().identity.identity?.memberships[0].permissions).toEqual(READ),
    )
    expect(screen.getByRole('dialog', { name: 'Excluir categoria' })).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toBe('Você não tem permissão para esta ação.')
    expect(
      (screen.getByRole('button', { name: 'Excluir categoria' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    expect((screen.getByRole('button', { name: 'Cancelar' }) as HTMLButtonElement).disabled).toBe(
      false,
    )
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancelar' })),
    )
  })
})
