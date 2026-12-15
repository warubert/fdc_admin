// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  category,
  createFakeCategoryGateway,
  failResult,
  type FakeCategoryResponses,
  okResult,
} from '../application/testing/fakeCategoryGateway'
import { renderCategories, resetNavigation } from './testing/renderCategories'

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
const camisetas = category('camisetas', 'Camisetas', 'roupas')

async function setup(update: FakeCategoryResponses['update'] = okResult(undefined)) {
  const categoryGateway = createFakeCategoryGateway({ list: okResult([roupas, camisetas]), update })
  const rendered = await renderCategories({ categoryGateway })
  await screen.findByRole('cell', { name: 'Camisetas' })
  return rendered
}

const editButton = () => screen.getByRole('button', { name: 'Editar Camisetas' })

describe('CategoriesScreen — edição', () => {
  it('"Editar X" abre o diálogo preenchido', async () => {
    const { user } = await setup()
    await user.click(editButton())
    expect(screen.getByRole('dialog', { name: 'Editar categoria' })).toBeTruthy()
    expect((screen.getByRole('textbox', { name: /Nome/ }) as HTMLInputElement).value).toBe(
      'Camisetas',
    )
  })

  it('após salvar avisa, fica na página atual, recarrega e devolve o foco', async () => {
    const { user, categoryGateway } = await setup()
    await user.click(editButton())
    const before = categoryGateway.calls.list.length
    categoryGateway.respond('list', okResult([roupas, { ...camisetas, name: 'Camisas' }]))
    const name = screen.getByRole('textbox', { name: /Nome/ })
    await user.clear(name)
    await user.type(name, 'Camisas')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByText('Categoria atualizada.')).toBeTruthy()
    expect(navigation.router.push).not.toHaveBeenCalled()
    expect(await screen.findByRole('cell', { name: 'Camisas' })).toBeTruthy()
    const reloads = categoryGateway.calls.list.slice(before).map(({ limit }) => limit)
    expect(reloads).toEqual(expect.arrayContaining([25, 100]))
    // A linha continua na página: o foco volta ao mesmo botão, agora com o novo nome.
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Editar Camisas' }))
  })

  it('cancelar devolve o foco ao botão "Editar X"', async () => {
    const { user } = await setup()
    await user.click(editButton())
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(document.activeElement).toBe(editButton())
  })

  it('categoria removida: fecha, avisa e recarrega a lista', async () => {
    const { user, categoryGateway } = await setup(failResult('not_found'))
    await user.click(editButton())
    categoryGateway.respond('list', okResult([roupas]))
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByText('Esta categoria não está mais disponível.')).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('cell', { name: 'Camisetas' })).toBeNull())
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { level: 1, name: 'Categorias' }),
    )
  })
})
