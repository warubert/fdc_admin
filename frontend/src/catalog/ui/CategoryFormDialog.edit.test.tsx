// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadCategoryIndex } from '../application/categoryThunks'
import {
  category,
  createFakeCategoryGateway,
  failResult,
  type FakeCategoryResponses,
  okResult,
} from '../application/testing/fakeCategoryGateway'
import type { Category } from '../domain/category'
import { CategoryFormDialog } from './CategoryFormDialog'
import { renderCategories } from './testing/renderCategories'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/categorias',
}))

afterEach(cleanup)

const roupas = category('roupas', 'Roupas')
const camisetas = category('camisetas', 'Camisetas', 'roupas')
const polos = category('polos', 'Polos', 'camisetas')
const calcados = category('calcados', 'Calçados')
const index = [roupas, camisetas, polos, calcados]

async function setup({
  editing = camisetas,
  list = okResult(index),
  update,
}: {
  editing?: Category
  list?: FakeCategoryResponses['list']
  update?: FakeCategoryResponses['update']
} = {}) {
  const categoryGateway = createFakeCategoryGateway({ list, ...(update ? { update } : {}) })
  const props = { onClose: vi.fn(), onSaved: vi.fn(), onRefresh: vi.fn(), onGone: vi.fn() }
  const rendered = await renderCategories({
    categoryGateway,
    ui: <CategoryFormDialog mode="edit" category={editing} {...props} />,
  })
  await act(() => rendered.store.dispatch(loadCategoryIndex()))
  return { ...rendered, ...props }
}

const nameInput = () => screen.getByRole('textbox', { name: /Nome/ }) as HTMLInputElement
const slugInput = () => screen.getByRole('textbox', { name: /Slug/ }) as HTMLInputElement
const parentSelect = () =>
  screen.getByRole('combobox', { name: 'Categoria pai' }) as HTMLSelectElement
const optionValues = () => Array.from(parentSelect().options).map((option) => option.value)
const submit = () => screen.getByRole('button', { name: 'Salvar alterações' })

describe('CategoryFormDialog — edição', () => {
  it('abre preenchido, com o texto de ajuda do slug e sem ação de excluir', async () => {
    await setup()
    expect(screen.getByRole('dialog', { name: 'Editar categoria' })).toBeTruthy()
    expect(nameInput().value).toBe('Camisetas')
    expect(slugInput().value).toBe('camisetas')
    expect(parentSelect().value).toBe('roupas')
    expect(
      screen.getByText('Alterar o nome não altera o slug. Em branco, o slug atual é mantido.'),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Excluir/ })).toBeNull()
  })

  it('não oferece a própria categoria nem descendentes como pai', async () => {
    await setup()
    expect(optionValues()).toEqual(['', 'calcados', 'roupas'])
  })

  it('alterar só o nome envia slug nulo e o pai atual', async () => {
    const { user, categoryGateway, onSaved } = await setup()
    await user.clear(nameInput())
    await user.type(nameInput(), 'Camisas')
    await user.click(submit())
    expect(categoryGateway.calls.update).toEqual([
      { id: 'camisetas', input: { name: 'Camisas', slug: null, parentId: 'roupas' } },
    ])
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('updated'))
  })

  it('envia o slug alterado', async () => {
    const { user, categoryGateway } = await setup()
    await user.clear(slugInput())
    await user.type(slugInput(), 'camisas')
    await user.click(submit())
    expect(categoryGateway.calls.update[0].input.slug).toBe('camisas')
  })

  it('"Sem categoria pai" envia pai nulo', async () => {
    const { user, categoryGateway } = await setup()
    await user.selectOptions(parentSelect(), '')
    await user.click(submit())
    expect(categoryGateway.calls.update[0].input.parentId).toBeNull()
  })

  it('pai atual fora do índice continua selecionado e é enviado', async () => {
    const orphan = category('orfa', 'Órfã', 'sumida')
    const { user, categoryGateway } = await setup({ editing: orphan })
    expect(parentSelect().value).toBe('sumida')
    expect(parentSelect().selectedOptions[0].textContent).toBe('Categoria não identificada')
    await user.click(submit())
    expect(categoryGateway.calls.update[0].input.parentId).toBe('sumida')
  })

  it('com o índice em falha, o envio com o pai atual continua possível', async () => {
    const { user, categoryGateway } = await setup({ list: failResult('network') })
    expect(parentSelect().value).toBe('roupas')
    await user.click(submit())
    expect(categoryGateway.calls.update[0].input.parentId).toBe('roupas')
  })

  it('409 mostra o erro no campo slug', async () => {
    const { user } = await setup({ update: failResult('conflict') })
    await user.click(submit())
    await screen.findByText('Este slug já está em uso por outra categoria.')
    expect(slugInput().getAttribute('aria-invalid')).toBe('true')
  })

  it('422 com pai alterado mostra a mensagem de ciclo e recarrega o índice', async () => {
    const { user, categoryGateway } = await setup({ update: failResult('validation') })
    const before = categoryGateway.calls.list.length
    await user.selectOptions(parentSelect(), 'calcados')
    await user.click(submit())
    expect(
      await screen.findByText(
        'Não foi possível salvar. Uma categoria não pode ficar dentro de si mesma nem de uma descendente; verifique também o slug.',
      ),
    ).toBeTruthy()
    expect(categoryGateway.calls.list.length).toBeGreaterThan(before)
    expect(parentSelect().value).toBe('calcados')
  })

  it('422 sem pai alterado mostra a mensagem geral', async () => {
    const { user } = await setup({ update: failResult('validation') })
    await user.click(submit())
    expect(
      await screen.findByText('Não foi possível salvar. Verifique o nome e o slug.'),
    ).toBeTruthy()
  })

  it('404 com a categoria ainda no índice recarregado mostra o erro no pai', async () => {
    const { user, onGone } = await setup({ update: failResult('not_found') })
    await user.clear(nameInput())
    await user.type(nameInput(), 'Camisas')
    await user.click(submit())
    await screen.findByText('A categoria pai escolhida não está mais disponível.')
    expect(parentSelect().getAttribute('aria-invalid')).toBe('true')
    expect(nameInput().value).toBe('Camisas')
    expect(onGone).not.toHaveBeenCalled()
  })

  it('404 com a categoria ausente do índice recarregado chama onGone', async () => {
    const { user, categoryGateway, onGone } = await setup({ update: failResult('not_found') })
    categoryGateway.respond('list', okResult([roupas, calcados]))
    await user.click(submit())
    await waitFor(() => expect(onGone).toHaveBeenCalledTimes(1))
  })

  it('404 com a recarga do índice em falha chama onGone', async () => {
    const { user, categoryGateway, onGone } = await setup({ update: failResult('not_found') })
    categoryGateway.respond('list', failResult('unavailable'))
    await user.click(submit())
    await waitFor(() => expect(onGone).toHaveBeenCalledTimes(1))
  })

  it.each([
    ['forbidden', 'Você não tem permissão para esta ação.'],
    ['unavailable', 'Serviço temporariamente indisponível. Tente novamente em instantes.'],
    ['unauthorized', 'Não foi possível confirmar sua sessão. Envie novamente.'],
  ] as const)('%s mostra a mensagem geral e mantém os dados', async (kind, text) => {
    const { user, onSaved, onRefresh } = await setup({ update: failResult(kind) })
    await user.clear(nameInput())
    await user.type(nameInput(), 'Camisas')
    await user.selectOptions(parentSelect(), 'calcados')
    await user.click(submit())
    expect((await screen.findByRole('alert')).textContent).toBe(text)
    expect(nameInput().value).toBe('Camisas')
    expect(slugInput().value).toBe('camisetas')
    expect(parentSelect().value).toBe('calcados')
    expect(onSaved).not.toHaveBeenCalled()
    expect(onRefresh).not.toHaveBeenCalled()
  })

  it('403 recarrega as permissões', async () => {
    const { user, gateway } = await setup({ update: failResult('forbidden') })
    const before = gateway.calls.getIdentity.length
    await user.click(submit())
    await screen.findByRole('alert')
    await waitFor(() => expect(gateway.calls.getIdentity.length).toBe(before + 1))
  })

  it.each(['network', 'unexpected'] as const)(
    '%s avisa do resultado incerto, pede recarga e não reenvia',
    async (kind) => {
      const { user, categoryGateway, onRefresh, onSaved } = await setup({
        update: failResult(kind),
      })
      await user.clear(nameInput())
      await user.type(nameInput(), 'Camisas')
      await user.click(submit())
      expect((await screen.findByRole('alert')).textContent).toBe(
        'Não foi possível confirmar se a categoria foi salva. Confira a lista antes de tentar de novo.',
      )
      expect(onRefresh).toHaveBeenCalledTimes(1)
      expect(onSaved).not.toHaveBeenCalled()
      expect(categoryGateway.calls.update).toHaveLength(1)
      expect(nameInput().value).toBe('Camisas')
    },
  )
})
