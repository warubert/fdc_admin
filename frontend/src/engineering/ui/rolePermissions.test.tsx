// @vitest-environment jsdom
// Visibilidade por permissão dos perfis na ficha técnica (ADR-021, ADR-003). A lista espelha as
// permissões que o backend entrega a cada papel; o painel decide só pelas permissões da sessão.
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeSpecificationGateway,
  okResult,
  summary,
  VERSION_ID,
} from '../application/testing/fakeSpecificationGateway'
import { SpecificationScreen } from './SpecificationScreen'
import { SpecificationVersionScreen } from './SpecificationVersionScreen'
import {
  renderEngineering,
  resetNavigation,
  type EngineeringNavigation,
} from './testing/renderEngineering'
import {
  approvedVersion,
  draftVersion,
  versionScreenGateways,
} from './testing/versionScreenFixtures'

const OWNER = [
  'catalog.products.read',
  'engineering.read',
  'engineering.manage',
  'materials.read',
  'resources.read',
]
const PRODUCTION_MANAGER = OWNER
const AUDITOR = ['catalog.products.read', 'engineering.read', 'materials.read', 'resources.read']
const CATALOG_MANAGER = ['catalog.products.read', 'catalog.products.write']

const navigation = vi.hoisted((): EngineeringNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/produtos',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { versaoId: VERSION_ID }))
afterEach(cleanup)

const MUTATIONS = [
  /Novo rascunho/,
  /Copiar de outra/,
  /Adicionar/,
  /Editar/,
  /Remover/,
  /Aprovar$/,
  /Tornar obsoleta/,
  /Criar revisão/,
  /Excluir/,
]
const NO_PERMISSION = { name: 'Você não tem permissão para acessar esta área.' }

describe('ficha da variante', () => {
  it.each([
    ['owner', OWNER],
    ['production_manager', PRODUCTION_MANAGER],
  ])('%s vê as ações de criação', async (_, permissions) => {
    await renderEngineering(<SpecificationScreen />, { permissions })
    expect(await screen.findByRole('button', { name: 'Novo rascunho vazio' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Copiar de outra variante' })).toBeTruthy()
  })

  it('auditor só lê: nenhuma ação de escrita', async () => {
    const specificationGateway = createFakeSpecificationGateway({
      listVersions: okResult([summary()]),
    })
    await renderEngineering(<SpecificationScreen />, { permissions: AUDITOR, specificationGateway })
    await screen.findByRole('heading', { level: 1, name: 'CAM-AZUL-M' })
    await screen.findByText('Rascunho')
    for (const name of MUTATIONS) expect(screen.queryByRole('button', { name })).toBeNull()
  })

  it('catalog_manager recebe acesso negado e nenhuma consulta de engenharia', async () => {
    const specificationGateway = createFakeSpecificationGateway()
    await renderEngineering(<SpecificationScreen />, {
      permissions: CATALOG_MANAGER,
      specificationGateway,
    })
    expect(await screen.findByRole('heading', NO_PERMISSION)).toBeTruthy()
    expect(specificationGateway.calls.listVersions).toHaveLength(0)
    expect(specificationGateway.calls.getCurrent).toHaveLength(0)
  })
})

describe('página da versão', () => {
  it.each([
    ['owner', OWNER],
    ['production_manager', PRODUCTION_MANAGER],
  ])('%s vê as ações do rascunho', async (_, permissions) => {
    const gateways = versionScreenGateways({ open: draftVersion })
    await renderEngineering(<SpecificationVersionScreen />, { ...gateways, permissions })
    expect(await screen.findByRole('button', { name: 'Aprovar' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Excluir rascunho' })).toBeTruthy()
  })

  it.each([
    ['rascunho', draftVersion],
    ['aprovada', approvedVersion],
  ])('auditor vê %s sem nenhuma ação', async (_, open) => {
    const gateways = versionScreenGateways({
      open,
      current: open.status === 'approved' ? open : null,
    })
    await renderEngineering(<SpecificationVersionScreen />, { ...gateways, permissions: AUDITOR })
    await screen.findByRole('heading', { name: 'Versão 2' })
    await waitFor(() => expect(screen.getByText('Tecido algodão')).toBeTruthy())
    for (const name of MUTATIONS) expect(screen.queryByRole('button', { name })).toBeNull()
  })

  it('catalog_manager recebe acesso negado e nenhuma consulta de engenharia', async () => {
    const gateways = versionScreenGateways({ open: draftVersion })
    await renderEngineering(<SpecificationVersionScreen />, {
      ...gateways,
      permissions: CATALOG_MANAGER,
    })
    expect(await screen.findByRole('heading', NO_PERMISSION)).toBeTruthy()
    expect(gateways.specificationGateway.calls.getVersion).toHaveLength(0)
    expect(gateways.materialGateway.calls.list).toHaveLength(0)
  })
})
