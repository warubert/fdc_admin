// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import { sessionEnded } from '../../identity/state/events'
import { loadCategoryIndex } from '../application/categoryThunks'
import type { Result } from '../application/ports'
import {
  category,
  createFakeCategoryGateway,
  failResult,
  type FakeCategoryResponses,
  okResult,
} from '../application/testing/fakeCategoryGateway'
import type { CatalogErrorKind } from '../domain/category'
import { CategoryFormDialog } from './CategoryFormDialog'
import { renderCategories } from './testing/renderCategories'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/categorias',
}))

afterEach(cleanup)

const index = [category('roupas', 'Roupas'), category('acessorios', 'Acessórios')]

async function setup({ create }: { create?: FakeCategoryResponses['create'] } = {}) {
  const categoryGateway = createFakeCategoryGateway({
    list: okResult(index),
    ...(create ? { create } : {}),
  })
  const props = { onClose: vi.fn(), onSaved: vi.fn(), onRefresh: vi.fn() }
  const rendered = await renderCategories({
    categoryGateway,
    ui: <CategoryFormDialog mode="create" {...props} />,
  })
  await act(() => rendered.store.dispatch(loadCategoryIndex()))
  return { ...rendered, ...props }
}

const nameInput = () => screen.getByRole('textbox', { name: /Nome/ }) as HTMLInputElement
const slugInput = () => screen.getByRole('textbox', { name: /Slug/ }) as HTMLInputElement
const parentSelect = () =>
  screen.getByRole('combobox', { name: 'Categoria pai' }) as HTMLSelectElement
const submit = () => screen.getByRole('button', { name: 'Criar categoria' }) as HTMLButtonElement

describe('CategoryFormDialog — criação', () => {
  it('abre com foco no nome e o texto de ajuda do slug', async () => {
    await setup()
    expect(screen.getByRole('dialog', { name: 'Nova categoria' })).toBeTruthy()
    expect(document.activeElement).toBe(nameInput())
    expect(screen.getByText('Opcional. Em branco, será gerado a partir do nome.')).toBeTruthy()
  })

  it('nome vazio bloqueia o envio com erro no campo', async () => {
    const { user, categoryGateway } = await setup()
    await user.type(nameInput(), '   ')
    await user.click(submit())
    expect(nameInput().getAttribute('aria-invalid')).toBe('true')
    const describedBy = nameInput().getAttribute('aria-describedby')!
    expect(document.getElementById(describedBy.split(' ')[0])?.textContent).toBe('Informe o nome.')
    expect(categoryGateway.calls.create).toHaveLength(0)
  })

  it('envia slug em branco como nulo e o pai escolhido', async () => {
    const { user, categoryGateway, onSaved } = await setup()
    await user.type(nameInput(), 'Camisetas')
    await user.selectOptions(parentSelect(), 'roupas')
    await user.click(submit())
    expect(categoryGateway.calls.create).toEqual([
      { name: 'Camisetas', slug: null, parentId: 'roupas' },
    ])
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('created'))
  })

  it('desabilita o envio enquanto aguarda a resposta', async () => {
    const pending = deferred<Result<{ id: string }>>()
    const { user, categoryGateway } = await setup({ create: () => pending.promise })
    await user.type(nameInput(), 'Camisetas')
    await user.click(submit())
    expect(submit().disabled).toBe(true)
    await user.click(submit())
    expect(categoryGateway.calls.create).toHaveLength(1)
    await act(async () => pending.resolve(okResult({ id: 'x' })))
  })

  it.each([
    ['conflict', 'slug', 'Este slug já está em uso por outra categoria.'],
    ['not_found', 'parent', 'A categoria pai escolhida não está mais disponível.'],
    ['validation', 'general', 'Não foi possível salvar. Verifique o nome e o slug.'],
    [
      'unavailable',
      'general',
      'Serviço temporariamente indisponível. Tente novamente em instantes.',
    ],
    ['forbidden', 'general', 'Você não tem permissão para esta ação.'],
    ['unauthorized', 'general', 'Não foi possível confirmar sua sessão. Envie novamente.'],
  ] as const)('%s mostra a mensagem e mantém os dados', async (kind, field, text) => {
    const { user, onSaved, onRefresh } = await setup({
      create: failResult(kind as CatalogErrorKind),
    })
    await user.type(nameInput(), 'Camisetas')
    await user.type(slugInput(), 'camisetas')
    await user.selectOptions(parentSelect(), 'roupas')
    await user.click(submit())
    const message = await screen.findByText(text)
    if (field === 'slug') {
      expect(slugInput().getAttribute('aria-invalid')).toBe('true')
      expect(slugInput().getAttribute('aria-describedby')).toContain(message.id)
    } else if (field === 'parent') {
      expect(parentSelect().getAttribute('aria-invalid')).toBe('true')
      expect(parentSelect().getAttribute('aria-describedby')).toContain(message.id)
    } else {
      expect(message.getAttribute('role')).toBe('alert')
    }
    expect(nameInput().value).toBe('Camisetas')
    expect(slugInput().value).toBe('camisetas')
    expect(onSaved).not.toHaveBeenCalled()
    expect(onRefresh).not.toHaveBeenCalled()
    expect(submit().disabled).toBe(false)
  })

  it.each([
    ['conflict', () => slugInput()],
    ['not_found', () => parentSelect()],
    ['validation', () => submit()],
  ] as const)('após %s o foco vai ao campo com erro ou ao envio', async (kind, target) => {
    const { user } = await setup({ create: failResult(kind) })
    await user.type(nameInput(), 'Camisetas')
    await user.click(submit())
    await waitFor(() => expect(document.activeElement).toBe(target()))
  })

  it('404 recarrega as opções de pai', async () => {
    const { user, categoryGateway } = await setup({ create: failResult('not_found') })
    const before = categoryGateway.calls.list.length
    await user.type(nameInput(), 'Camisetas')
    await user.click(submit())
    await screen.findByText('A categoria pai escolhida não está mais disponível.')
    expect(categoryGateway.calls.list.length).toBeGreaterThan(before)
  })

  it('403 recarrega as permissões', async () => {
    const { user, gateway } = await setup({ create: failResult('forbidden') })
    const before = gateway.calls.getIdentity.length
    await user.type(nameInput(), 'Camisetas')
    await user.click(submit())
    await screen.findByText('Você não tem permissão para esta ação.')
    expect(gateway.calls.getIdentity.length).toBe(before + 1)
  })

  it('401 com a sessão encerrada não mostra a mensagem de reenvio', async () => {
    let end = () => {}
    const { user, store } = await setup({
      create: () => {
        end()
        return failResult('unauthorized')
      },
    })
    end = () => store.dispatch(sessionEnded({ reason: 'expired' }))
    await user.type(nameInput(), 'Camisetas')
    await user.click(submit())
    await waitFor(() => expect(store.getState().session.status).toBe('anonymous'))
    expect(screen.queryByText('Não foi possível confirmar sua sessão. Envie novamente.')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it.each(['network', 'unexpected'] as const)(
    '%s avisa do resultado incerto, pede recarga e não reenvia',
    async (kind) => {
      const { user, categoryGateway, onRefresh, onSaved } = await setup({
        create: failResult(kind),
      })
      await user.type(nameInput(), 'Camisetas')
      await user.click(submit())
      expect(
        await screen.findByText(
          'Não foi possível confirmar se a categoria foi salva. Confira a lista antes de tentar de novo.',
        ),
      ).toBeTruthy()
      expect(onRefresh).toHaveBeenCalledTimes(1)
      expect(onSaved).not.toHaveBeenCalled()
      expect(categoryGateway.calls.create).toHaveLength(1)
      expect(nameInput().value).toBe('Camisetas')
    },
  )

  it('Cancelar sem alterações fecha direto', async () => {
    const { user, onClose } = await setup()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('com alterações, Escape pede confirmação e só fecha se confirmado', async () => {
    const { user, onClose } = await setup()
    await user.type(nameInput(), 'Camisetas')
    await user.keyboard('{Escape}')
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Continuar editando' }))
    expect(onClose).not.toHaveBeenCalled()
    expect(nameInput().value).toBe('Camisetas')

    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    await user.click(await screen.findByRole('button', { name: 'Descartar alterações' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
