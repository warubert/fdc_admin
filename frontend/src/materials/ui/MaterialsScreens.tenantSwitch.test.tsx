// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred, ok } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeMaterialCategoryGateway,
  materialCategory,
  okResult as okCategory,
} from '../application/testing/fakeMaterialCategoryGateway'
import {
  createFakeMaterialGateway,
  MATERIAL_ID,
  material,
  materialDetails,
  okResult,
} from '../application/testing/fakeMaterialGateway'
import type { MaterialCategory } from '../domain/materialCategory'
import type { Material, MaterialDetails } from '../domain/material'
import { MaterialCategoriesScreen } from './MaterialCategoriesScreen'
import { MaterialDetailScreen } from './MaterialDetailScreen'
import { MaterialsScreen } from './MaterialsScreen'
import { tenantContextReset } from '../../identity/state/events'
import type { AppStore } from '../../store/store'
import { materialListApplied } from '../state/materialsSlice'
import {
  renderMaterials,
  resetNavigation,
  type MaterialsNavigation,
} from './testing/renderMaterials'
import { renderWithTwoStores, switchToBeta, twoStores } from './testing/twoStores'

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

describe('lista de materiais', () => {
  it('descarta a resposta atrasada e volta à página 1 sem filtro', async () => {
    resetNavigation(navigation, { query: 'pagina=2&estado=ativo' })
    const pending = deferred<Result<Material[]>>()
    const materialGateway = createFakeMaterialGateway({ list: () => pending.promise })
    const { user, store } = await renderWithTwoStores(<MaterialsScreen />, { materialGateway })
    await screen.findByText('Carregando materiais…')

    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/materiais'))
    await act(async () => pending.resolve(okResult([material({ name: 'Material da Alfa' })])))
    expect(screen.queryByText('Material da Alfa')).toBeNull()
    expect(store.getState().materials.page.items).toEqual([])
  })
})

describe('sinal de volta à lista', () => {
  it('a lista descarta o sinal antigo, e a página aberta depois não volta à lista', async () => {
    // A seleção da loja no login emite a troca. Quem chega à lista já cumpriu o "voltar à
    // lista"; sem descartar o sinal ali, a primeira página de material aberta voltava à lista
    // (defeito encontrado no roteiro manual da etapa 8).
    const materialGateway = createFakeMaterialGateway({
      list: okResult([material()]),
      get: okResult(materialDetails()),
    })
    const stale = (s: AppStore) => s.dispatch(tenantContextReset({ reason: 'switch' }))
    const list = await renderMaterials(<MaterialsScreen />, {
      materialGateway,
      beforeRender: stale,
    })
    await waitFor(() => expect(list.store.getState().materials.listRequired).toBe(false))
    cleanup()

    resetNavigation(navigation, { materialId: MATERIAL_ID })
    const { store } = await renderMaterials(<MaterialDetailScreen />, {
      materialGateway,
      beforeRender: (s) => {
        stale(s)
        s.dispatch(materialListApplied())
      },
    })
    expect(await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })).toBeTruthy()
    expect(navigation.router.replace).not.toHaveBeenCalledWith('/materiais')
    expect(store.getState().materials.listRequired).toBe(false)
  })
})

describe('categorias de material', () => {
  it('descarta a resposta atrasada e volta à página 1', async () => {
    resetNavigation(navigation, { query: 'pagina=3', path: '/materiais/categorias' })
    const pending = deferred<Result<MaterialCategory[]>>()
    const materialCategoryGateway = createFakeMaterialCategoryGateway({
      list: () => pending.promise,
    })
    const { user, store } = await renderWithTwoStores(<MaterialCategoriesScreen />, {
      materialCategoryGateway,
    })
    await screen.findByText('Carregando categorias…')

    await switchToBeta(user)
    await waitFor(() =>
      expect(navigation.router.replace).toHaveBeenCalledWith('/materiais/categorias'),
    )
    await act(async () => pending.resolve(okCategory([materialCategory('x', 'Categoria da Alfa')])))
    expect(screen.queryByText('Categoria da Alfa')).toBeNull()
    expect(store.getState().materialCategories.page.items).toEqual([])
  })
})

describe('página do material', () => {
  beforeEach(() => resetNavigation(navigation, { materialId: MATERIAL_ID }))

  it('consulta pendente: volta a /materiais e não mostra a resposta atrasada', async () => {
    const pending = deferred<Result<MaterialDetails>>()
    const materialGateway = createFakeMaterialGateway({ get: () => pending.promise })
    const { user, store } = await renderWithTwoStores(<MaterialDetailScreen />, { materialGateway })
    await screen.findByText('Carregando material…')
    const loads = materialGateway.calls.get.length

    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/materiais'))
    expect(store.getState().materials.listRequired).toBe(false)
    await act(async () => pending.resolve(okResult(materialDetails({ name: 'Material da Alfa' }))))
    expect(screen.queryByText('Material da Alfa')).toBeNull()
    expect(store.getState().materials.current.details).toBeNull()
    expect(materialGateway.calls.get.length).toBe(loads)
  })

  it('volta a /materiais mesmo quando a nova loja não tem materials.read', async () => {
    const materialGateway = createFakeMaterialGateway({ get: okResult(materialDetails()) })
    const { user, gateway } = await renderWithTwoStores(<MaterialDetailScreen />, {
      materialGateway,
      permissions: ['materials.read', 'materials.manage'],
      betaPermissions: ['catalog.products.read'],
    })
    // A recarga de permissões feita pelo acesso negado já enxerga a Loja Beta como ativa.
    gateway.respond(
      'getIdentity',
      ok(twoStores('tenant-b', ['materials.read', 'materials.manage'], ['catalog.products.read'])),
    )
    await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })
    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/materiais'))
    await waitFor(() => expect(screen.queryByText('Tecido algodão')).toBeNull())
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
  })

  it('formulário com alterações pede confirmação de descarte ao trocar de loja', async () => {
    const materialGateway = createFakeMaterialGateway({ get: okResult(materialDetails()) })
    const { user } = await renderWithTwoStores(<MaterialDetailScreen />, {
      materialGateway,
      materialCategoryGateway: createFakeMaterialCategoryGateway({
        list: okCategory([materialCategory('mc-1', 'Tecidos')]),
      }),
    })
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar material' })
    await user.type(dialog.querySelector('input') as HTMLInputElement, ' rascunho')

    await switchToBeta(user)
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Descartar alterações' }))
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/materiais'))
    expect(materialGateway.calls.update).toHaveLength(0)
  })
})
