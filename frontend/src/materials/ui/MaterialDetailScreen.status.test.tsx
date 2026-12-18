// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeMaterialGateway,
  failResult,
  MATERIAL_ID,
  materialDetails,
  okResult,
} from '../application/testing/fakeMaterialGateway'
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

const render = (options: Parameters<typeof renderMaterials>[1] = {}) =>
  renderMaterials(<MaterialDetailScreen />, options)

describe('estado do material', () => {
  it('inativar pede confirmação com o texto de consequência e anuncia o sucesso', async () => {
    const gw = createFakeMaterialGateway({ get: okResult(materialDetails()) })
    const { user } = await render({ materialGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Inativar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Inativar material?' })
    expect(
      within(dialog).getByText(
        /não aceitará novos movimentos de estoque nem será aceito em novas fichas técnicas/,
      ),
    ).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Inativar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.setStatus).toEqual([{ id: MATERIAL_ID, status: 'inactive' }])
    expect(screen.getByRole('status').textContent).toBe('Material inativado.')
    expect(screen.getByRole('button', { name: 'Reativar' })).toBeTruthy()
    expect(screen.getByText('Inativo')).toBeTruthy()
  })

  it('reativar confirma e anuncia o sucesso', async () => {
    const gw = createFakeMaterialGateway({ get: okResult(materialDetails({ status: 'inactive' })) })
    const { user } = await render({ materialGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Reativar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Reativar material?' })
    expect(
      within(dialog).getByText(/volta a aceitar movimentos de estoque e fichas técnicas/),
    ).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Reativar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.setStatus).toEqual([{ id: MATERIAL_ID, status: 'active' }])
    expect(screen.getByRole('status').textContent).toBe('Material reativado.')
  })

  it('só com materials.manage aparecem as ações', async () => {
    await render({
      permissions: READ,
      materialGateway: createFakeMaterialGateway({ get: okResult(materialDetails()) }),
    })
    await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })
    expect(screen.queryByRole('button', { name: 'Inativar' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Reativar' })).toBeNull()
  })

  it('404 mostra a indisponibilidade', async () => {
    const gw = createFakeMaterialGateway({
      get: okResult(materialDetails()),
      setStatus: failResult('not_found'),
    })
    const { user } = await render({ materialGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Inativar' }))
    gw.respond('get', failResult('not_found'))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Inativar' }),
    )
    expect(await screen.findByText('Este material não está disponível.')).toBeTruthy()
  })

  it('resultado incerto não repete, mantém o estado anterior e recarrega o material', async () => {
    const gw = createFakeMaterialGateway({
      get: okResult(materialDetails()),
      setStatus: failResult('network'),
    })
    const { user } = await render({ materialGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Inativar' }))
    const dialog = await screen.findByRole('dialog')
    const loads = gw.calls.get.length
    await user.click(within(dialog).getByRole('button', { name: 'Inativar' }))
    expect(
      await within(dialog).findByText(
        'Não foi possível confirmar se o estado mudou. Confira antes de tentar de novo.',
      ),
    ).toBeTruthy()
    expect(gw.calls.setStatus).toHaveLength(1)
    expect(gw.calls.get.length).toBeGreaterThan(loads)
    expect(screen.getByText('Ativo')).toBeTruthy()
  })
})
