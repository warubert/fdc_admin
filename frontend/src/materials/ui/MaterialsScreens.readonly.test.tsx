// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeMaterialCategoryGateway,
  materialCategory,
  okResult as okCategory,
} from '../application/testing/fakeMaterialCategoryGateway'
import {
  createFakeMaterialGateway,
  failResult,
  MATERIAL_ID,
  materialDetails,
  material,
  okResult,
} from '../application/testing/fakeMaterialGateway'
import { MaterialCategoriesScreen } from './MaterialCategoriesScreen'
import { MaterialDetailScreen } from './MaterialDetailScreen'
import { MaterialsScreen } from './MaterialsScreen'
import {
  READ,
  READ_MANAGE,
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

beforeEach(() => resetNavigation(navigation, { materialId: MATERIAL_ID }))
afterEach(cleanup)

const DENIED = 'Você não tem permissão para acessar esta área.'

describe('só com materials.read', () => {
  it('a lista de materiais não tem ações de escrita', async () => {
    await renderMaterials(<MaterialsScreen />, {
      permissions: READ,
      materialGateway: createFakeMaterialGateway({ list: okResult([material()]) }),
    })
    await screen.findByRole('link', { name: 'Tecido algodão' })
    expect(screen.queryByRole('button', { name: 'Novo material' })).toBeNull()
  })

  it('as categorias não têm ações de escrita', async () => {
    await renderMaterials(<MaterialCategoriesScreen />, {
      permissions: READ,
      materialCategoryGateway: createFakeMaterialCategoryGateway({
        list: okCategory([materialCategory('mc-1', 'Tecidos')]),
      }),
    })
    await screen.findByText('Tecidos')
    expect(screen.queryByRole('button', { name: 'Nova categoria' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Renomear/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Excluir/ })).toBeNull()
    expect(screen.queryByRole('columnheader', { name: 'Ações' })).toBeNull()
  })

  it('a página do material não tem ações de escrita', async () => {
    await renderMaterials(<MaterialDetailScreen />, {
      permissions: READ,
      materialGateway: createFakeMaterialGateway({ get: okResult(materialDetails()) }),
    })
    await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })
    for (const name of ['Editar', 'Inativar', 'Reativar', 'Habilitar unidade']) {
      expect(screen.queryByRole('button', { name })).toBeNull()
    }
  })
})

describe('sem materials.read', () => {
  it.each([
    ['lista', <MaterialsScreen key="a" />],
    ['categorias', <MaterialCategoriesScreen key="b" />],
    ['material', <MaterialDetailScreen key="c" />],
  ])('%s mostra acesso negado e não chama os gateways', async (_name, screenElement) => {
    const materialGateway = createFakeMaterialGateway()
    const materialCategoryGateway = createFakeMaterialCategoryGateway()
    await renderMaterials(screenElement, {
      permissions: ['catalog.products.read'],
      materialGateway,
      materialCategoryGateway,
    })
    expect(await screen.findByRole('heading', { name: DENIED })).toBeTruthy()
    expect(materialGateway.calls.list).toHaveLength(0)
    expect(materialGateway.calls.get).toHaveLength(0)
    expect(materialGateway.calls.listUnits).toHaveLength(0)
    expect(materialCategoryGateway.calls.list).toHaveLength(0)
  })
})

describe('403 numa escrita', () => {
  it('mantém os dados e mostra a mensagem de permissão', async () => {
    const materialGateway = createFakeMaterialGateway({
      get: okResult(materialDetails()),
      setStatus: failResult('forbidden'),
    })
    const { user } = await renderMaterials(<MaterialDetailScreen />, {
      permissions: READ_MANAGE,
      materialGateway,
    })
    await user.click(await screen.findByRole('button', { name: 'Inativar' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(dialog.querySelectorAll('button')[1] as HTMLButtonElement)
    expect(await screen.findByText('Você não tem permissão para esta ação.')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Tecido algodão' })).toBeTruthy()
  })
})
