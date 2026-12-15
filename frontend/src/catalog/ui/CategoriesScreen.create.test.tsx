// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  category,
  createFakeCategoryGateway,
  okResult,
} from '../application/testing/fakeCategoryGateway'
import { READ, renderCategories, resetNavigation } from './testing/renderCategories'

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

const heading = () => screen.getByRole('heading', { level: 1, name: 'Categorias' })
const headerButton = () =>
  within(heading().closest('.page-heading') as HTMLElement).getByRole('button', {
    name: 'Nova categoria',
  })

describe('CategoriesScreen — criação', () => {
  it('sem escrita não oferece criação', async () => {
    await renderCategories({ permissions: READ })
    await screen.findByText('Nenhuma categoria cadastrada.')
    expect(screen.queryByRole('button', { name: 'Nova categoria' })).toBeNull()
  })

  it('"Nova categoria" da lista vazia abre o diálogo', async () => {
    const { user } = await renderCategories()
    const empty = (await screen.findByText('Nenhuma categoria cadastrada.')).parentElement!
    await user.click(within(empty).getByRole('button', { name: 'Nova categoria' }))
    expect(screen.getByRole('dialog', { name: 'Nova categoria' })).toBeTruthy()
  })

  it('após criar fecha, avisa, volta à página 1 e recarrega página e índice', async () => {
    const categoryGateway = createFakeCategoryGateway({ list: okResult([]) })
    const { user } = await renderCategories({ categoryGateway })
    await screen.findByText('Nenhuma categoria cadastrada.')
    const listCalls = categoryGateway.calls.list.length

    await user.click(headerButton())
    categoryGateway.respond('list', okResult([category('camisetas', 'Camisetas')]))
    await user.type(screen.getByRole('textbox', { name: /Nome/ }), 'Camisetas')
    await user.click(screen.getByRole('button', { name: 'Criar categoria' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByText('Categoria criada.').closest('[aria-live="polite"]')).toBeTruthy()
    expect(navigation.router.push).toHaveBeenCalledWith('/categorias', { scroll: false })
    expect(await screen.findByRole('cell', { name: 'Camisetas' })).toBeTruthy()
    // Página (offset 0, 25 itens) e índice (100 itens).
    const reloads = categoryGateway.calls.list.slice(listCalls)
    expect(reloads.map(({ limit, offset }) => ({ limit, offset }))).toEqual(
      expect.arrayContaining([
        { limit: 25, offset: 0 },
        { limit: 100, offset: 0 },
      ]),
    )
    expect(document.activeElement).toBe(headerButton())
  })

  it('usa uma única região de status para carregamento e avisos', async () => {
    const { user } = await renderCategories()
    await screen.findByText('Nenhuma categoria cadastrada.')
    await user.click(headerButton())
    await user.type(screen.getByRole('textbox', { name: /Nome/ }), 'Camisetas')
    await user.click(screen.getByRole('button', { name: 'Criar categoria' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Categoria criada.'))
    expect(screen.getAllByRole('status')).toHaveLength(1)
  })

  it('em outra página, a criação navega para a página 1', async () => {
    resetNavigation(navigation, 'pagina=3')
    const { user } = await renderCategories()
    await screen.findByText('Não há mais categorias.')
    await user.click(headerButton())
    await user.type(screen.getByRole('textbox', { name: /Nome/ }), 'Camisetas')
    await user.click(screen.getByRole('button', { name: 'Criar categoria' }))
    await waitFor(() =>
      expect(navigation.router.push).toHaveBeenCalledWith('/categorias', { scroll: false }),
    )
  })

  it('cancelar fecha sem aviso e devolve o foco', async () => {
    const { user } = await renderCategories()
    await screen.findByText('Nenhuma categoria cadastrada.')
    await user.click(headerButton())
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByText('Categoria criada.')).toBeNull()
    expect(document.activeElement).toBe(headerButton())
  })
})
