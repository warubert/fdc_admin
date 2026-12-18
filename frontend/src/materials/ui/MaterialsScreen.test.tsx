// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  materialCategories,
  createFakeMaterialCategoryGateway,
  failResult as failCategory,
  okResult as okCategory,
} from '../application/testing/fakeMaterialCategoryGateway'
import {
  createFakeMaterialGateway,
  failResult,
  material,
  materialDetails,
  materials,
  okResult,
  paginateMaterials,
} from '../application/testing/fakeMaterialGateway'
import type { Material } from '../domain/material'
import { MaterialsScreen } from './MaterialsScreen'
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
  pathname: '/materiais',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation))
afterEach(cleanup)

const render = (options: Parameters<typeof renderMaterials>[1] = {}) =>
  renderMaterials(<MaterialsScreen />, options)

describe('MaterialsScreen — acesso', () => {
  it('sem materials.read mostra acesso negado e não consulta', async () => {
    const materialGateway = createFakeMaterialGateway()
    await render({ permissions: ['catalog.products.read'], materialGateway })
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(materialGateway.calls.list).toHaveLength(0)
  })
})

describe('MaterialsScreen — estados', () => {
  it('mostra carregamento acessível, o título e o link das categorias', async () => {
    const pending = deferred<Result<Material[]>>()
    await render({ materialGateway: createFakeMaterialGateway({ list: () => pending.promise }) })
    expect(screen.getByRole('heading', { name: 'Materiais' })).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('Carregando materiais…')
    expect(screen.getByRole('link', { name: 'Categorias de material' }).getAttribute('href')).toBe(
      '/materiais/categorias',
    )
  })

  it('vazio sem filtro oferece "Novo material" com permissão', async () => {
    await render()
    expect(await screen.findByText('Nenhum material cadastrado.')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Novo material' }).length).toBeGreaterThan(0)
  })

  it('vazio sem permissão de gestão não oferece "Novo material"', async () => {
    await render({ permissions: READ })
    expect(await screen.findByText('Nenhum material cadastrado.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Novo material' })).toBeNull()
  })

  it('vazio com filtro oferece "Ver todos"', async () => {
    resetNavigation(navigation, { query: 'estado=inativo' })
    await render()
    expect(await screen.findByText('Nenhum material neste estado.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ver todos' }).getAttribute('href')).toBe('/materiais')
  })

  it('mostra nome com link, categoria, unidade-base e estado', async () => {
    await render({
      materialGateway: createFakeMaterialGateway({
        list: okResult([material({ status: 'inactive' })]),
      }),
    })
    const link = await screen.findByRole('link', { name: 'Tecido algodão' })
    expect(link.getAttribute('href')).toBe('/materiais/11111111-1111-4111-8111-111111111111')
    const table = screen.getByRole('table')
    expect(within(table).getByText('Tecidos')).toBeTruthy()
    expect(within(table).getByText('Metro (m)')).toBeTruthy()
    expect(within(table).getByText('Inativo')).toBeTruthy()
  })

  it('falha mostra a mensagem e "Tentar novamente" consulta de novo', async () => {
    const gw = createFakeMaterialGateway({ list: failResult('unavailable') })
    const { user } = await render({ materialGateway: gw })
    expect(
      await screen.findByText(
        'Serviço temporariamente indisponível. Tente novamente em instantes.',
      ),
    ).toBeTruthy()
    gw.respond('list', okResult([material()]))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByRole('link', { name: 'Tecido algodão' })).toBeTruthy()
  })
})

describe('MaterialsScreen — filtro e paginação no endereço', () => {
  it('consulta com o filtro do endereço', async () => {
    resetNavigation(navigation, { query: 'estado=ativo&pagina=2' })
    const gw = createFakeMaterialGateway()
    await render({ materialGateway: gw })
    await waitFor(() => expect(gw.calls.list.length).toBe(1))
    expect(gw.calls.list[0]).toMatchObject({ limit: 25, offset: 25, status: 'active' })
  })

  it('trocar o filtro volta à página 1', async () => {
    resetNavigation(navigation, { query: 'pagina=3' })
    const { user } = await render({
      materialGateway: createFakeMaterialGateway({ list: okResult([material()]) }),
    })
    await screen.findByRole('link', { name: 'Tecido algodão' })
    await user.selectOptions(screen.getByLabelText('Estado'), 'Inativos')
    expect(navigation.router.push).toHaveBeenCalledWith('/materiais?estado=inativo', {
      scroll: false,
    })
  })

  it('pagina pelo endereço mantendo o filtro', async () => {
    resetNavigation(navigation, { query: 'estado=ativo' })
    const { user } = await render({
      materialGateway: createFakeMaterialGateway({ list: paginateMaterials(materials(30)) }),
    })
    const nav = await screen.findByRole('navigation', { name: 'Paginação dos materiais' })
    await user.click(within(nav).getByRole('button', { name: /Próxima página/ }))
    expect(navigation.router.push).toHaveBeenCalledWith('/materiais?pagina=2&estado=ativo', {
      scroll: false,
    })
  })

  it.each(['pagina=0', 'estado=x', 'pagina=a&estado=ativo'])(
    'corrige o parâmetro inválido (%s)',
    async (query) => {
      resetNavigation(navigation, { query })
      const gw = createFakeMaterialGateway()
      await render({ materialGateway: gw })
      await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/materiais'))
      expect(gw.calls.list).toHaveLength(0)
    },
  )
})

describe('MaterialFormDialog — criação', () => {
  const open = async (options: Parameters<typeof renderMaterials>[1] = {}) => {
    const rendered = await render(options)
    await screen.findByText('Nenhum material cadastrado.')
    await rendered.user.click(screen.getAllByRole('button', { name: 'Novo material' })[0])
    const dialog = await screen.findByRole('dialog', { name: 'Novo material' })
    return { ...rendered, dialog }
  }
  const categoryGateway = () =>
    createFakeMaterialCategoryGateway({
      list: okCategory(materialCategories(2)),
    })

  it('sem categorias avisa e oferece o link, sem formulário', async () => {
    const { dialog } = await open()
    expect(
      await within(dialog).findByText(
        'Cadastre uma categoria de material antes de criar materiais.',
      ),
    ).toBeTruthy()
    expect(
      within(dialog).getByRole('link', { name: 'Categorias de material' }).getAttribute('href'),
    ).toBe('/materiais/categorias')
    expect(within(dialog).queryByLabelText(/^Nome/)).toBeNull()
  })

  it('agrupa a unidade-base por dimensão e avisa que é imutável', async () => {
    const { dialog } = await open({ materialCategoryGateway: categoryGateway() })
    const select = await within(dialog).findByLabelText(/^Unidade-base/)
    await waitFor(() => expect(within(dialog).getAllByRole('option').length).toBeGreaterThan(5))
    const groups = Array.from(select.querySelectorAll('optgroup')).map((group) => group.label)
    expect(groups).toEqual(['Contagem', 'Massa', 'Comprimento', 'Volume'])
    expect(within(dialog).getByText('A unidade-base não poderá ser alterada depois.')).toBeTruthy()
  })

  it('valida os campos obrigatórios', async () => {
    const gw = createFakeMaterialGateway()
    const { dialog, user } = await open({
      materialCategoryGateway: categoryGateway(),
      materialGateway: gw,
    })
    await within(dialog).findByRole('option', { name: 'Categoria 1' })
    await user.click(within(dialog).getByRole('button', { name: 'Criar material' }))
    expect(await within(dialog).findByText('Informe o nome.')).toBeTruthy()
    expect(within(dialog).getByText('Escolha a categoria.')).toBeTruthy()
    expect(within(dialog).getByText('Escolha a unidade-base.')).toBeTruthy()
    await user.type(within(dialog).getByLabelText(/^Nome/), 'a'.repeat(201))
    await user.click(within(dialog).getByRole('button', { name: 'Criar material' }))
    expect(await within(dialog).findByText('Use no máximo 200 caracteres.')).toBeTruthy()
    expect(gw.calls.create).toHaveLength(0)
  })

  it('cria e navega para a página do material', async () => {
    const gw = createFakeMaterialGateway({
      create: () => okResult(materialDetails()),
    })
    const { dialog, user } = await open({
      materialCategoryGateway: categoryGateway(),
      materialGateway: gw,
    })
    await within(dialog).findByRole('option', { name: 'Categoria 1' })
    await user.type(within(dialog).getByLabelText(/^Nome/), ' Tecido algodão ')
    await user.selectOptions(within(dialog).getByLabelText(/^Categoria/), 'Categoria 2')
    await user.selectOptions(within(dialog).getByLabelText(/^Unidade-base/), 'Metro (m)')
    await user.click(within(dialog).getByRole('button', { name: 'Criar material' }))
    await waitFor(() =>
      expect(navigation.router.push).toHaveBeenCalledWith(
        '/materiais/11111111-1111-4111-8111-111111111111',
      ),
    )
    expect(gw.calls.create).toEqual([{ name: 'Tecido algodão', categoryId: 'mc-2', baseUnit: 'm' }])
  })

  it('404 da categoria mostra o erro junto ao campo e recarrega o índice', async () => {
    const gw = createFakeMaterialGateway({ create: failResult('not_found') })
    const categories = categoryGateway()
    const { dialog, user } = await open({
      materialCategoryGateway: categories,
      materialGateway: gw,
    })
    await within(dialog).findByRole('option', { name: 'Categoria 1' })
    await user.type(within(dialog).getByLabelText(/^Nome/), 'Tecido')
    await user.selectOptions(within(dialog).getByLabelText(/^Categoria/), 'Categoria 1')
    await user.selectOptions(within(dialog).getByLabelText(/^Unidade-base/), 'Metro (m)')
    const before = categories.calls.list.length
    await user.click(within(dialog).getByRole('button', { name: 'Criar material' }))
    expect(
      await within(dialog).findByText('A categoria escolhida não está mais disponível.'),
    ).toBeTruthy()
    await waitFor(() => expect(categories.calls.list.length).toBeGreaterThan(before))
  })

  it('falha das unidades bloqueia salvar e permite nova tentativa', async () => {
    const gw = createFakeMaterialGateway({ listUnits: failResult('unavailable') })
    const { dialog, user } = await open({
      materialCategoryGateway: categoryGateway(),
      materialGateway: gw,
    })
    const retry = await within(dialog).findByRole('button', { name: 'Tentar novamente' })
    expect(
      (within(dialog).getByRole('button', { name: 'Criar material' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true)
    gw.respond('listUnits', okResult([{ code: 'm', dimension: 'length' }]))
    await user.click(retry)
    await within(dialog).findByRole('option', { name: 'Metro (m)' })
    expect(
      (within(dialog).getByRole('button', { name: 'Criar material' }) as HTMLButtonElement)
        .disabled,
    ).toBe(false)
  })

  it('índice truncado avisa; índice com falha oferece nova tentativa', async () => {
    const full = createFakeMaterialCategoryGateway({
      list: ({ offset }) => okCategory(materialCategories(1000).slice(offset, offset + 100)),
    })
    const first = await open({ materialCategoryGateway: full })
    expect(
      await within(first.dialog).findByText('Só as primeiras 1.000 categorias foram carregadas.'),
    ).toBeTruthy()
    cleanup()
    const broken = createFakeMaterialCategoryGateway({ list: failCategory('unavailable') })
    const second = await open({ materialCategoryGateway: broken })
    expect(
      await within(second.dialog).findByRole('button', { name: 'Tentar novamente' }),
    ).toBeTruthy()
  })

  it('envia uma única vez com o formulário ocupado', async () => {
    const pending = deferred<Result<ReturnType<typeof materialDetails>>>()
    const gw = createFakeMaterialGateway({ create: () => pending.promise })
    const { dialog, user } = await open({
      materialCategoryGateway: categoryGateway(),
      materialGateway: gw,
    })
    await within(dialog).findByRole('option', { name: 'Categoria 1' })
    await user.type(within(dialog).getByLabelText(/^Nome/), 'Tecido')
    await user.selectOptions(within(dialog).getByLabelText(/^Categoria/), 'Categoria 1')
    await user.selectOptions(within(dialog).getByLabelText(/^Unidade-base/), 'Metro (m)')
    const submit = within(dialog).getByRole('button', { name: 'Criar material' })
    await user.click(submit)
    await user.click(submit)
    expect(gw.calls.create).toHaveLength(1)
    expect(dialog.querySelector('form')?.getAttribute('aria-busy')).toBe('true')
    pending.resolve(okResult(materialDetails()))
    await waitFor(() => expect(navigation.router.push).toHaveBeenCalled())
  })
})
