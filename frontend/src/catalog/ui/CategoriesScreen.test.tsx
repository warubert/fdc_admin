// @vitest-environment jsdom
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { membership, ok } from '../../identity/application/testing/fakeIdentityGateway'
import { buildIdentity, deferred } from '../../identity/application/testing/fakeIdentityGateway'
import {
  categories,
  category,
  createFakeCategoryGateway,
  failResult,
  okResult,
  paginate,
} from '../application/testing/fakeCategoryGateway'
import type { Result } from '../application/ports'
import type { Category } from '../domain/category'
import { UnsavedChangesProvider } from '../../identity/ui/UnsavedChanges'
import { CategoriesScreen } from './CategoriesScreen'
import { READ, READ_WRITE, renderCategories, resetNavigation } from './testing/renderCategories'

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

describe('CategoriesScreen — acesso', () => {
  it('sem leitura do catálogo mostra acesso negado e não consulta categorias', async () => {
    const categoryGateway = createFakeCategoryGateway()
    await renderCategories({ permissions: ['inventory.stock.read'], categoryGateway })
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(categoryGateway.calls.list).toHaveLength(0)
  })
})

describe('CategoriesScreen — estados', () => {
  it('mostra carregamento acessível na primeira carga', async () => {
    const pending = deferred<Result<Category[]>>()
    const categoryGateway = createFakeCategoryGateway({ list: () => pending.promise })
    await renderCategories({ categoryGateway })
    expect(screen.getByRole('status').textContent).toBe('Carregando categorias…')
  })

  it('página 1 vazia com escrita oferece "Nova categoria"', async () => {
    await renderCategories()
    expect(await screen.findByText('Nenhuma categoria cadastrada.')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Nova categoria' }).length).toBeGreaterThan(0)
  })

  it('página 1 vazia sem escrita não oferece "Nova categoria"', async () => {
    await renderCategories({ permissions: READ })
    expect(await screen.findByText('Nenhuma categoria cadastrada.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Nova categoria' })).toBeNull()
  })

  it('mostra os itens com o nome do pai vindo do índice, mesmo de outra página', async () => {
    const roupas = category('roupas', 'Roupas')
    const pageItems = [category('camisetas', 'Camisetas', 'roupas')]
    const categoryGateway = createFakeCategoryGateway({
      list: ({ limit }) => okResult(limit === 100 ? [roupas, ...pageItems] : pageItems),
    })
    await renderCategories({ categoryGateway })
    const row = (await screen.findByText('Camisetas')).closest('tr')!
    expect(within(row).getAllByRole('cell')[2].textContent).toBe('Roupas')
  })

  it('falha do índice não impede a lista: o pai fica neutro', async () => {
    const pageItems = [category('camisetas', 'Camisetas', 'roupas')]
    const categoryGateway = createFakeCategoryGateway({
      list: ({ limit }) => (limit === 100 ? failResult('network') : okResult(pageItems)),
    })
    await renderCategories({ categoryGateway })
    const row = (await screen.findByText('Camisetas')).closest('tr')!
    expect(within(row).getAllByRole('cell')[2].textContent).toBe('Categoria não identificada')
  })

  it('falha da lista mostra a mensagem e "Tentar novamente" consulta de novo', async () => {
    const categoryGateway = createFakeCategoryGateway({
      list: ({ limit }) => (limit === 25 ? failResult('unavailable') : okResult([])),
    })
    const { user } = await renderCategories({ categoryGateway })
    expect(
      await screen.findByText(
        'Serviço temporariamente indisponível. Tente novamente em instantes.',
      ),
    ).toBeTruthy()
    categoryGateway.respond('list', okResult([category('a', 'Alfa')]))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByText('Alfa')).toBeTruthy()
  })

  it('recarga com itens anteriores mantém a lista ocupada e a paginação desabilitada', async () => {
    const all = categories(30)
    const categoryGateway = createFakeCategoryGateway({ list: paginate(all) })
    const { rerender } = await renderCategories({ categoryGateway })
    await screen.findByText('Categoria 1')
    const pending = deferred<Result<Category[]>>()
    categoryGateway.respond('list', () => pending.promise)
    // Navega para a página 2: a mesma tela lê o novo parâmetro do endereço.
    navigation.params = new URLSearchParams('pagina=2')
    rerender(
      <UnsavedChangesProvider>
        <CategoriesScreen />
      </UnsavedChangesProvider>,
    )
    const table = await screen.findByRole('table')
    expect(table.closest('[aria-busy="true"]')).toBeTruthy()
    expect(
      (screen.getByRole('button', { name: 'Próxima página' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    await act(async () => pending.resolve(okResult(all.slice(25))))
  })
})

describe('CategoriesScreen — paginação pelo endereço', () => {
  it('?pagina=2 consulta com offset 25', async () => {
    resetNavigation(navigation, 'pagina=2')
    const categoryGateway = createFakeCategoryGateway({ list: paginate(categories(30)) })
    await renderCategories({ categoryGateway })
    await screen.findByText('Categoria 26')
    expect(categoryGateway.calls.list.some((call) => call.limit === 25 && call.offset === 25)).toBe(
      true,
    )
  })

  it('próxima e anterior navegam pelo endereço sem rolar a página', async () => {
    resetNavigation(navigation, 'pagina=2')
    const categoryGateway = createFakeCategoryGateway({ list: paginate(categories(60)) })
    const { user } = await renderCategories({ categoryGateway })
    await screen.findByText('Categoria 26')
    await user.click(screen.getByRole('button', { name: 'Próxima página' }))
    expect(navigation.router.push).toHaveBeenLastCalledWith('/categorias?pagina=3', {
      scroll: false,
    })
    await user.click(screen.getByRole('button', { name: 'Página anterior' }))
    expect(navigation.router.push).toHaveBeenLastCalledWith('/categorias', { scroll: false })
  })

  it('endereço inválido volta à primeira página', async () => {
    resetNavigation(navigation, 'pagina=abc')
    const categoryGateway = createFakeCategoryGateway()
    await renderCategories({ categoryGateway })
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/categorias'))
    expect(categoryGateway.calls.list.some((call) => call.limit === 25 && call.offset === 0)).toBe(
      true,
    )
  })

  it('página além do fim mostra o aviso com link para a primeira', async () => {
    resetNavigation(navigation, 'pagina=9')
    await renderCategories({
      categoryGateway: createFakeCategoryGateway({ list: paginate(categories(30)) }),
    })
    expect(await screen.findByText('Não há mais categorias.')).toBeTruthy()
    const link = screen.getByRole('link', { name: 'Ir para a primeira página' })
    expect(link.getAttribute('href')).toBe('/categorias')
  })
  it.each(['402', '999999'])(
    '?pagina=%s, além do limite de deslocamento, mostra o fim sem consultar a página',
    async (pagina) => {
      resetNavigation(navigation, `pagina=${pagina}`)
      const categoryGateway = createFakeCategoryGateway({ list: paginate(categories(30)) })
      await renderCategories({ categoryGateway })
      expect(await screen.findByText('Não há mais categorias.')).toBeTruthy()
      expect(screen.getByRole('link', { name: 'Ir para a primeira página' })).toBeTruthy()
      expect(screen.queryByRole('alert')).toBeNull()
      // Só o índice de opções de pai (limite 100) é consultado, nunca a página pedida.
      expect(categoryGateway.calls.list.some((call) => call.limit === 25)).toBe(false)
      expect(categoryGateway.calls.list.every((call) => call.offset <= 10_000)).toBe(true)
    },
  )

  it('na página 401 completa, "Próxima página" fica desabilitada', async () => {
    resetNavigation(navigation, 'pagina=401')
    const categoryGateway = createFakeCategoryGateway({ list: okResult(categories(25)) })
    await renderCategories({ categoryGateway })
    await screen.findAllByText('Categoria 1')
    expect(
      (screen.getByRole('button', { name: 'Próxima página' }) as HTMLButtonElement).disabled,
    ).toBe(true)
  })
})

describe('CategoriesScreen — 403', () => {
  it('recarrega as permissões e mostra acesso negado se a leitura foi retirada', async () => {
    const pending = deferred<Result<Category[]>>()
    const categoryGateway = createFakeCategoryGateway({ list: () => pending.promise })
    const { gateway } = await renderCategories({ categoryGateway })
    gateway.respond(
      'getIdentity',
      ok(
        buildIdentity({
          activeTenantId: 'tenant-a',
          memberships: [membership({ permissions: [] })],
        }),
      ),
    )
    await act(async () => pending.resolve(failResult('forbidden')))
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(gateway.calls.getIdentity.length).toBeGreaterThanOrEqual(2)
  })

  it('se a leitura continuar, mostra a mensagem de permissão da lista', async () => {
    const categoryGateway = createFakeCategoryGateway({
      list: ({ limit }) => (limit === 25 ? failResult('forbidden') : okResult([])),
    })
    await renderCategories({ categoryGateway, permissions: READ_WRITE })
    expect(
      await screen.findByText('Você não tem permissão para ver as categorias desta loja.'),
    ).toBeTruthy()
  })
})
