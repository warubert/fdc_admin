// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import { createMaterial } from '../application/materialThunks'
import type { Result } from '../application/ports'
import {
  createFakeMaterialCategoryGateway,
  materialCategories,
  okResult as okCategory,
} from '../application/testing/fakeMaterialCategoryGateway'
import {
  conversion,
  createFakeMaterialGateway,
  failResult,
  MATERIAL_ID,
  materialDetails,
  okResult,
} from '../application/testing/fakeMaterialGateway'
import type { MaterialDetails } from '../domain/material'
import { MaterialDetailScreen } from './MaterialDetailScreen'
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

beforeEach(() => resetNavigation(navigation, { materialId: MATERIAL_ID }))
afterEach(cleanup)

const withCm = () =>
  materialDetails({}, [conversion(), conversion({ unitCode: 'cm', factorToBase: '0.010000' })])

const render = (options: Parameters<typeof renderMaterials>[1] = {}) =>
  renderMaterials(<MaterialDetailScreen />, options)

describe('MaterialDetailScreen — dados', () => {
  it('mostra nome, categoria, unidade-base e estado, com volta à lista', async () => {
    await render({ materialGateway: createFakeMaterialGateway({ get: okResult(withCm()) }) })
    expect(await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })).toBeTruthy()
    const data = screen.getByText('Categoria').closest('dl') as HTMLElement
    expect(within(data).getByText('Tecidos')).toBeTruthy()
    expect(within(data).getByText('Metro (m)')).toBeTruthy()
    expect(within(data).getByText('Ativo')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar aos materiais' }).getAttribute('href')).toBe(
      '/materiais',
    )
  })

  it('mostra carregamento acessível', async () => {
    const pending = deferred<Result<MaterialDetails>>()
    await render({ materialGateway: createFakeMaterialGateway({ get: () => pending.promise }) })
    expect(screen.getByRole('status').textContent).toBe('Carregando material…')
  })

  it('id inválido não consulta e mostra a indisponibilidade', async () => {
    resetNavigation(navigation, { materialId: 'abc' })
    const gw = createFakeMaterialGateway()
    await render({ materialGateway: gw })
    expect(await screen.findByText('Este material não está disponível.')).toBeTruthy()
    expect(gw.calls.get).toHaveLength(0)
    expect(screen.getByRole('link', { name: 'Voltar aos materiais' })).toBeTruthy()
  })

  it.each(['not_found', 'forbidden'] as const)('%s mostra a indisponibilidade', async (kind) => {
    await render({ materialGateway: createFakeMaterialGateway({ get: failResult(kind) }) })
    expect(await screen.findByText('Este material não está disponível.')).toBeTruthy()
  })

  it('falha mostra a mensagem e "Tentar novamente" consulta de novo', async () => {
    const gw = createFakeMaterialGateway({ get: failResult('unavailable') })
    const { user } = await render({ materialGateway: gw })
    expect(
      await screen.findByText(
        'Serviço temporariamente indisponível. Tente novamente em instantes.',
      ),
    ).toBeTruthy()
    gw.respond('get', okResult(withCm()))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })).toBeTruthy()
  })

  it('o aviso de criação gravado antes da navegação aparece uma única vez', async () => {
    const gw = createFakeMaterialGateway({ get: okResult(withCm()) })
    function Harness() {
      const [open, setOpen] = useState(false)
      return open ? (
        <MaterialDetailScreen />
      ) : (
        <button type="button" onClick={() => setOpen(true)}>
          Abrir
        </button>
      )
    }
    const { store, user } = await renderMaterials(<Harness />, { materialGateway: gw })
    await store.dispatch(
      createMaterial({ name: 'Tecido algodão', categoryId: 'mc-1', baseUnit: 'm' }),
    )
    expect(store.getState().materials.notice).toEqual({ materialId: MATERIAL_ID, kind: 'created' })
    await user.click(screen.getByRole('button', { name: 'Abrir' }))
    await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })
    expect(screen.getByRole('status').textContent).toBe('Material criado.')
    expect(store.getState().materials.notice).toBeNull()
  })
})

describe('MaterialDetailScreen — edição', () => {
  const categoryGateway = () =>
    createFakeMaterialCategoryGateway({ list: okCategory(materialCategories(2)) })

  const openEdit = async (
    gw = createFakeMaterialGateway({ get: okResult(withCm()) }),
    permissions?: string[],
  ) => {
    const rendered = await render({
      materialGateway: gw,
      materialCategoryGateway: categoryGateway(),
      ...(permissions ? { permissions } : {}),
    })
    await rendered.user.click(await screen.findByRole('button', { name: 'Editar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar material' })
    await within(dialog).findByRole('option', { name: 'Categoria 1' })
    return { ...rendered, dialog }
  }

  it('mostra a unidade-base como texto e envia só nome e categoria', async () => {
    const gw = createFakeMaterialGateway({
      get: okResult(withCm()),
      update: (id, input) =>
        okResult(materialDetails({ id, name: input.name }, withCm().conversions as never)),
    })
    const { dialog, user } = await openEdit(gw)
    expect(within(dialog).queryByRole('combobox', { name: /Unidade-base/ })).toBeNull()
    expect(within(dialog).getByText('Metro (m)')).toBeTruthy()
    const name = within(dialog).getByLabelText(/^Nome/)
    await user.clear(name)
    await user.type(name, 'Tecido novo')
    await user.selectOptions(within(dialog).getByLabelText(/^Categoria/), 'Categoria 2')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.update).toEqual([
      { id: MATERIAL_ID, input: { name: 'Tecido novo', categoryId: 'mc-2' } },
    ])
    expect(screen.getByRole('status').textContent).toBe('Material atualizado.')
    expect(await screen.findByRole('heading', { level: 1, name: 'Tecido novo' })).toBeTruthy()
  })

  it('404 recarrega índice e material; material existente mostra a categoria indisponível', async () => {
    const gw = createFakeMaterialGateway({
      get: okResult(withCm()),
      update: failResult('not_found'),
    })
    const { dialog, user } = await openEdit(gw)
    const loads = gw.calls.get.length
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    expect(
      await within(dialog).findByText('A categoria escolhida não está mais disponível.'),
    ).toBeTruthy()
    expect(gw.calls.get.length).toBeGreaterThan(loads)
  })

  it('404 com o material sumido fecha o diálogo e mostra a indisponibilidade', async () => {
    const gw = createFakeMaterialGateway({
      get: okResult(withCm()),
      update: failResult('not_found'),
    })
    const { dialog, user } = await openEdit(gw)
    gw.respond('get', failResult('not_found'))
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await screen.findByText('Este material não está disponível.')).toBeTruthy()
  })

  it('material inativo continua editável', async () => {
    const gw = createFakeMaterialGateway({
      get: okResult(materialDetails({ status: 'inactive' })),
    })
    const { dialog } = await openEdit(gw)
    expect(dialog).toBeTruthy()
    expect(screen.getByText('Inativo')).toBeTruthy()
  })

  it('valida o nome e mantém o dado em erro', async () => {
    const gw = createFakeMaterialGateway({
      get: okResult(withCm()),
      update: failResult('validation'),
    })
    const { dialog, user } = await openEdit(gw)
    const name = within(dialog).getByLabelText(/^Nome/)
    await user.clear(name)
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    expect(await within(dialog).findByText('Informe o nome.')).toBeTruthy()
    await user.type(name, 'Novo nome')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    expect(
      await within(dialog).findByText('Não foi possível salvar. Verifique os dados.'),
    ).toBeTruthy()
    expect((name as HTMLInputElement).value).toBe('Novo nome')
  })

  it('sem gestão não há botão de editar', async () => {
    await render({
      permissions: READ,
      materialGateway: createFakeMaterialGateway({ get: okResult(withCm()) }),
    })
    await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
  })
})

describe('MaterialDetailScreen — ação "Estoque"', () => {
  it('com inventory.stock.read mostra o link para a página de estoque', async () => {
    await render({
      permissions: [...READ, 'inventory.stock.read'],
      materialGateway: createFakeMaterialGateway({ get: okResult(withCm()) }),
    })
    const link = await screen.findByRole('link', { name: 'Estoque' })
    expect(link.getAttribute('href')).toBe(`/materiais/${MATERIAL_ID}/estoque`)
  })

  it('material inativo também mostra o link', async () => {
    await render({
      permissions: [...READ, 'inventory.stock.read'],
      materialGateway: createFakeMaterialGateway({
        get: okResult(materialDetails({ status: 'inactive' })),
      }),
    })
    expect(await screen.findByRole('link', { name: 'Estoque' })).toBeTruthy()
  })

  it('sem inventory.stock.read o link não existe', async () => {
    await render({
      permissions: READ,
      materialGateway: createFakeMaterialGateway({ get: okResult(withCm()) }),
    })
    await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })
    expect(screen.queryByRole('link', { name: 'Estoque' })).toBeNull()
  })
})
