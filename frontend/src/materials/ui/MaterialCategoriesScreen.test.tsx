// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeMaterialCategoryGateway,
  failResult,
  materialCategories,
  materialCategory,
  okResult,
  paginateMaterialCategories,
} from '../application/testing/fakeMaterialCategoryGateway'
import type { MaterialCategory } from '../domain/materialCategory'
import { MaterialCategoriesScreen } from './MaterialCategoriesScreen'
import {
  READ,
  renderMaterials,
  resetNavigation,
  type MaterialsNavigation,
} from './testing/renderMaterials'

const navigation = vi.hoisted((): MaterialsNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/materiais/categorias',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { path: '/materiais/categorias' }))
afterEach(cleanup)

const render = (options: Parameters<typeof renderMaterials>[1] = {}) =>
  renderMaterials(<MaterialCategoriesScreen />, options)

describe('estados da lista', () => {
  it('mostra carregamento acessível, título e link de volta', async () => {
    const pending = deferred<Result<MaterialCategory[]>>()
    await render({
      materialCategoryGateway: createFakeMaterialCategoryGateway({ list: () => pending.promise }),
    })
    expect(screen.getByRole('heading', { name: 'Categorias de material' })).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('Carregando categorias…')
    expect(screen.getByRole('link', { name: 'Voltar aos materiais' }).getAttribute('href')).toBe(
      '/materiais',
    )
  })

  it('lista vazia oferece criar com permissão', async () => {
    await render()
    expect(await screen.findByText('Nenhuma categoria de material cadastrada.')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Nova categoria' }).length).toBeGreaterThan(0)
  })

  it('lista vazia sem permissão de gestão não oferece criar', async () => {
    await render({ permissions: READ })
    expect(await screen.findByText('Nenhuma categoria de material cadastrada.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Nova categoria' })).toBeNull()
  })

  it('mostra os itens com renomear e excluir acessíveis pelo nome', async () => {
    await render({
      materialCategoryGateway: createFakeMaterialCategoryGateway({
        list: okResult([materialCategory('mc-1', 'Tecidos')]),
      }),
    })
    expect(await screen.findByText('Tecidos')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Renomear Tecidos' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Excluir Tecidos' })).toBeTruthy()
  })

  it('falha mostra a mensagem e "Tentar novamente" consulta de novo', async () => {
    const gw = createFakeMaterialCategoryGateway({ list: failResult('unavailable') })
    const { user } = await render({ materialCategoryGateway: gw })
    expect(
      await screen.findByText(
        'Serviço temporariamente indisponível. Tente novamente em instantes.',
      ),
    ).toBeTruthy()
    gw.respond('list', okResult([materialCategory('mc-1', 'Tecidos')]))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByText('Tecidos')).toBeTruthy()
  })

  it('pagina pelo endereço', async () => {
    const all = materialCategories(30)
    const gw = createFakeMaterialCategoryGateway({ list: paginateMaterialCategories(all) })
    const { user } = await render({ materialCategoryGateway: gw })
    expect(await screen.findByText('Categoria 1')).toBeTruthy()
    expect(gw.calls.list[0]).toMatchObject({ limit: 25, offset: 0 })
    const nav = screen.getByRole('navigation', { name: 'Paginação das categorias de material' })
    await user.click(within(nav).getByRole('button', { name: /Próxima página/ }))
    expect(navigation.router.push).toHaveBeenCalledWith('/materiais/categorias?pagina=2', {
      scroll: false,
    })
  })

  it('corrige parâmetro de página inválido', async () => {
    resetNavigation(navigation, { query: 'pagina=abc', path: '/materiais/categorias' })
    await render()
    await waitFor(() =>
      expect(navigation.router.replace).toHaveBeenCalledWith('/materiais/categorias'),
    )
  })
})

describe('criar', () => {
  it('cria, anuncia o sucesso e recarrega a lista', async () => {
    const gw = createFakeMaterialCategoryGateway()
    const { user } = await render({ materialCategoryGateway: gw })
    await screen.findByText('Nenhuma categoria de material cadastrada.')
    await user.click(screen.getAllByRole('button', { name: 'Nova categoria' })[0])
    const dialog = await screen.findByRole('dialog', { name: 'Nova categoria de material' })
    await user.type(within(dialog).getByLabelText(/^Nome/), '  Tecidos ')
    await user.click(within(dialog).getByRole('button', { name: 'Criar categoria' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.create).toEqual([{ name: 'Tecidos' }])
    expect(screen.getByRole('status').textContent).toBe('Categoria criada.')
    expect(gw.calls.list.length).toBeGreaterThan(1)
  })

  it('valida o nome antes de enviar', async () => {
    const gw = createFakeMaterialCategoryGateway()
    const { user } = await render({ materialCategoryGateway: gw })
    await screen.findByText('Nenhuma categoria de material cadastrada.')
    await user.click(screen.getAllByRole('button', { name: 'Nova categoria' })[0])
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Criar categoria' }))
    expect(await within(dialog).findByText('Informe o nome.')).toBeTruthy()
    await user.type(within(dialog).getByLabelText(/^Nome/), 'a'.repeat(101))
    await user.click(within(dialog).getByRole('button', { name: 'Criar categoria' }))
    expect(await within(dialog).findByText('Use no máximo 100 caracteres.')).toBeTruthy()
    expect(gw.calls.create).toHaveLength(0)
  })

  it('409 mostra o conflito junto ao campo e mantém o dado', async () => {
    const gw = createFakeMaterialCategoryGateway({ create: failResult('conflict') })
    const { user } = await render({ materialCategoryGateway: gw })
    await screen.findByText('Nenhuma categoria de material cadastrada.')
    await user.click(screen.getAllByRole('button', { name: 'Nova categoria' })[0])
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/^Nome/), 'tecidos')
    await user.click(within(dialog).getByRole('button', { name: 'Criar categoria' }))
    const field = within(dialog).getByLabelText(/^Nome/)
    expect(
      await within(dialog).findByText('Já existe uma categoria de material com esse nome.'),
    ).toBeTruthy()
    expect(field.getAttribute('aria-invalid')).toBe('true')
    expect((field as HTMLInputElement).value).toBe('tecidos')
  })

  it('envia uma única vez com o formulário ocupado', async () => {
    const pending = deferred<Result<MaterialCategory>>()
    const gw = createFakeMaterialCategoryGateway({ create: () => pending.promise })
    const { user } = await render({ materialCategoryGateway: gw })
    await screen.findByText('Nenhuma categoria de material cadastrada.')
    await user.click(screen.getAllByRole('button', { name: 'Nova categoria' })[0])
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/^Nome/), 'Tecidos')
    const submit = within(dialog).getByRole('button', { name: 'Criar categoria' })
    await user.click(submit)
    await user.click(submit)
    expect(gw.calls.create).toHaveLength(1)
    expect(dialog.querySelector('form')?.getAttribute('aria-busy')).toBe('true')
    pending.resolve(okResult(materialCategory('x', 'Tecidos')))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('resultado incerto mantém o diálogo, avisa e recarrega a lista', async () => {
    const gw = createFakeMaterialCategoryGateway({ create: failResult('network') })
    const { user } = await render({ materialCategoryGateway: gw })
    await screen.findByText('Nenhuma categoria de material cadastrada.')
    await user.click(screen.getAllByRole('button', { name: 'Nova categoria' })[0])
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/^Nome/), 'Tecidos')
    await user.click(within(dialog).getByRole('button', { name: 'Criar categoria' }))
    expect(
      await within(dialog).findByText(
        'Não foi possível confirmar se a categoria foi salva. Confira a lista antes de tentar de novo.',
      ),
    ).toBeTruthy()
    expect(gw.calls.create).toHaveLength(1)
    expect(gw.calls.list.length).toBeGreaterThan(1)
  })
})

describe('renomear', () => {
  const setup = (
    gw = createFakeMaterialCategoryGateway({
      list: okResult([materialCategory('mc-1', 'Tecidos')]),
    }),
  ) => render({ materialCategoryGateway: gw })

  it('renomeia e anuncia o sucesso', async () => {
    const gw = createFakeMaterialCategoryGateway({
      list: okResult([materialCategory('mc-1', 'Tecidos')]),
    })
    const { user } = await setup(gw)
    await user.click(await screen.findByRole('button', { name: 'Renomear Tecidos' }))
    const dialog = await screen.findByRole('dialog', { name: 'Renomear categoria de material' })
    const field = within(dialog).getByLabelText(/^Nome/)
    expect((field as HTMLInputElement).value).toBe('Tecidos')
    await user.clear(field)
    await user.type(field, 'Tecidos planos')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.rename).toEqual([{ id: 'mc-1', input: { name: 'Tecidos planos' } }])
    expect(screen.getByRole('status').textContent).toBe('Categoria renomeada.')
  })

  it('404 fecha o diálogo, informa e recarrega', async () => {
    const gw = createFakeMaterialCategoryGateway({
      list: okResult([materialCategory('mc-1', 'Tecidos')]),
      rename: failResult('not_found'),
    })
    const { user } = await setup(gw)
    await user.click(await screen.findByRole('button', { name: 'Renomear Tecidos' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/^Nome/), ' 2')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('status').textContent).toBe('Esta categoria não está mais disponível.')
    expect(gw.calls.list.length).toBeGreaterThan(1)
  })
})

describe('excluir', () => {
  it('confirma, exclui e anuncia', async () => {
    const gw = createFakeMaterialCategoryGateway({
      list: okResult([materialCategory('mc-1', 'Tecidos')]),
    })
    const { user } = await render({ materialCategoryGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Excluir Tecidos' }))
    const dialog = await screen.findByRole('dialog', { name: 'Excluir a categoria Tecidos?' })
    await user.click(within(dialog).getByRole('button', { name: 'Excluir' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.remove).toEqual(['mc-1'])
    expect(screen.getByRole('status').textContent).toBe('Categoria excluída.')
  })

  it('409 explica e mantém a categoria', async () => {
    const gw = createFakeMaterialCategoryGateway({
      list: okResult([materialCategory('mc-1', 'Tecidos')]),
      remove: failResult('conflict'),
    })
    const { user } = await render({ materialCategoryGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Excluir Tecidos' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Excluir' }))
    expect(
      await within(dialog).findByText('Só é possível excluir categorias sem materiais.'),
    ).toBeTruthy()
    expect(screen.getAllByText('Tecidos').length).toBeGreaterThan(0)
  })

  it('404 informa e recarrega', async () => {
    const gw = createFakeMaterialCategoryGateway({
      list: okResult([materialCategory('mc-1', 'Tecidos')]),
      remove: failResult('not_found'),
    })
    const { user } = await render({ materialCategoryGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Excluir Tecidos' }))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Excluir' }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('status').textContent).toBe('Esta categoria não está mais disponível.')
  })

  it('volta uma página quando a atual esvazia', async () => {
    resetNavigation(navigation, { query: 'pagina=2', path: '/materiais/categorias' })
    const all = materialCategories(26)
    const gw = createFakeMaterialCategoryGateway({ list: paginateMaterialCategories(all) })
    const { user } = await render({ materialCategoryGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Excluir Categoria 26' }))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Excluir' }),
    )
    await waitFor(() =>
      expect(navigation.router.replace).toHaveBeenCalledWith('/materiais/categorias'),
    )
  })
})
