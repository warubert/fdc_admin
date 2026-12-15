// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  categories,
  category,
  createFakeCategoryGateway,
  failResult,
  type FakeCategoryResponses,
  okResult,
  paginate,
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

const roupas = category('roupas', 'Roupas')
const calcados = category('calcados', 'Calçados')

async function setup(
  remove: FakeCategoryResponses['remove'] = okResult(undefined),
  list: FakeCategoryResponses['list'] = okResult([roupas, calcados]),
) {
  const categoryGateway = createFakeCategoryGateway({ list, remove })
  const rendered = await renderCategories({ categoryGateway })
  return rendered
}

const title = () => screen.getByRole('heading', { level: 1, name: 'Categorias' })

describe('CategoriesScreen — exclusão', () => {
  it('sem escrita não oferece excluir', async () => {
    await renderCategories({
      permissions: READ,
      categoryGateway: createFakeCategoryGateway({ list: okResult([roupas]) }),
    })
    await screen.findByRole('cell', { name: 'Roupas' })
    expect(screen.queryByRole('button', { name: 'Excluir Roupas' })).toBeNull()
  })

  it('"Excluir X" abre a confirmação; cancelar devolve o foco ao botão', async () => {
    const { user } = await setup()
    await user.click(await screen.findByRole('button', { name: 'Excluir Roupas' }))
    expect(screen.getByRole('dialog', { name: 'Excluir categoria' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Excluir Roupas' }))
  })

  it('após excluir avisa, recarrega página e índice e foca o título', async () => {
    const { user, categoryGateway } = await setup()
    await user.click(await screen.findByRole('button', { name: 'Excluir Roupas' }))
    const before = categoryGateway.calls.list.length
    categoryGateway.respond('list', okResult([calcados]))
    await user.click(screen.getByRole('button', { name: 'Excluir categoria' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByText('Categoria excluída.')).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('cell', { name: 'Roupas' })).toBeNull())
    const reloads = categoryGateway.calls.list.slice(before).map(({ limit }) => limit)
    expect(reloads).toEqual(expect.arrayContaining([25, 100]))
    expect(document.activeElement).toBe(title())
  })

  it('excluir o único item da página 3 leva à página 2', async () => {
    resetNavigation(navigation, 'pagina=3')
    const all = categories(51)
    const { user } = await setup(okResult(undefined), paginate(all))
    await user.click(await screen.findByRole('button', { name: 'Excluir Categoria 51' }))
    await user.click(screen.getByRole('button', { name: 'Excluir categoria' }))
    await waitFor(() =>
      expect(navigation.router.replace).toHaveBeenCalledWith('/categorias?pagina=2'),
    )
  })

  it('categoria já removida: fecha, avisa e recarrega', async () => {
    const { user, categoryGateway } = await setup(failResult('not_found'))
    await user.click(await screen.findByRole('button', { name: 'Excluir Roupas' }))
    categoryGateway.respond('list', okResult([calcados]))
    await user.click(screen.getByRole('button', { name: 'Excluir categoria' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByText('Esta categoria não está mais disponível.')).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('cell', { name: 'Roupas' })).toBeNull())
    expect(document.activeElement).toBe(title())
  })
})
