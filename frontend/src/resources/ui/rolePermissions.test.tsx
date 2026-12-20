// @vitest-environment jsdom
// Visibilidade por permissão dos perfis na área "Recursos" (ADR-019, ADR-003). A lista espelha as
// permissões que o backend entrega a cada papel; o painel decide só pelas permissões da sessão,
// nunca pelo nome do papel.
import { cleanup, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { navigationAreas } from '../../identity/domain/navigation'
import type { Membership } from '../../identity/domain/types'
import {
  createFakeEmployeeGateway,
  createFakeJobFunctionGateway,
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  jobFunction,
  laborRate,
  okResult,
  paginate,
  workCenter,
  WORK_CENTER_ID,
} from '../application/testing/fakeResourceGateways'
import { EmployeesScreen } from './EmployeesScreen'
import { JobFunctionsScreen } from './JobFunctionsScreen'
import { MachinesScreen } from './MachinesScreen'
import { ResourcesNav } from './ResourcesNav'
import { WorkCenterDetailScreen } from './WorkCenterDetailScreen'
import { WorkCentersScreen } from './WorkCentersScreen'
import {
  ALL,
  renderResources,
  resetNavigation,
  type ResourcesNavigation,
} from './testing/renderResources'

const OWNER = ALL
const PRODUCTION_MANAGER = ALL
const AUDITOR = ['resources.read', 'inventory.costs.read']
const CATALOG_MANAGER = ['catalog.products.read', 'catalog.products.write']
const ONLY_EMPLOYEES = ['resources.employees.read']
const NO_COSTS = ['resources.read', 'resources.manage']

const navigation = vi.hoisted((): ResourcesNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/recursos/centros',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation))
afterEach(cleanup)

const membership = (role: Membership['role'], permissions: string[]): Membership => ({
  tenantId: 'a',
  name: 'Loja a',
  slug: 'loja-a',
  isOwner: role === 'owner',
  role,
  permissions,
})

const withCenter = () => createFakeWorkCenterGateway({ list: okResult([workCenter()]) })

const NO_PERMISSION = { name: 'Você não tem permissão para acessar esta área.' }

describe('navegação por perfil', () => {
  it.each([
    ['owner', OWNER],
    ['production_manager', PRODUCTION_MANAGER],
    ['auditor', AUDITOR],
  ] as const)('%s vê "Recursos"', (role, permissions) => {
    const ids = navigationAreas(membership(role, [...permissions])).map((area) => area.id)
    expect(ids).toContain('resources')
  })

  it('catalog_manager não vê "Recursos"', () => {
    const ids = navigationAreas(membership('catalog_manager', CATALOG_MANAGER)).map(
      (area) => area.id,
    )
    expect(ids).not.toContain('resources')
  })

  it('quem só tem resources.employees.read vê "Recursos"', () => {
    const ids = navigationAreas(membership('auditor', ONLY_EMPLOYEES)).map((area) => area.id)
    expect(ids).toContain('resources')
  })

  it('auditor vê as entradas de recursos, sem "Colaboradores"', async () => {
    await renderResources(<ResourcesNav />, { permissions: AUDITOR })
    const labels = screen.getAllByRole('link').map((link) => link.textContent)
    expect(labels).toEqual(['Centros de trabalho', 'Máquinas', 'Funções'])
  })
})

describe('telas por perfil', () => {
  it.each([
    ['owner', OWNER],
    ['production_manager', PRODUCTION_MANAGER],
  ])('%s vê as listas com ações de escrita', async (_role, permissions) => {
    await renderResources(<WorkCentersScreen />, { permissions })
    expect(
      (await screen.findAllByRole('button', { name: 'Novo centro de trabalho' })).length,
    ).toBeGreaterThan(0)
    cleanup()
    await renderResources(<MachinesScreen />, { permissions, workCenterGateway: withCenter() })
    expect((await screen.findAllByRole('button', { name: 'Nova máquina' })).length).toBeGreaterThan(
      0,
    )
    cleanup()
    await renderResources(<JobFunctionsScreen />, { permissions })
    expect((await screen.findAllByRole('button', { name: 'Nova função' })).length).toBeGreaterThan(
      0,
    )
    cleanup()
    await renderResources(<EmployeesScreen />, {
      permissions,
      jobFunctionGateway: createFakeJobFunctionGateway({ list: okResult([jobFunction()]) }),
    })
    expect(
      (await screen.findAllByRole('button', { name: 'Novo colaborador' })).length,
    ).toBeGreaterThan(0)
  })

  it('auditor vê centros, máquinas e funções sem ações e sem colaboradores', async () => {
    const employeeGateway = createFakeEmployeeGateway()
    await renderResources(<WorkCentersScreen />, { permissions: AUDITOR })
    await screen.findByText('Nenhum centro de trabalho cadastrado.')
    expect(screen.queryByRole('button', { name: 'Novo centro de trabalho' })).toBeNull()
    cleanup()
    await renderResources(<MachinesScreen />, { permissions: AUDITOR })
    await screen.findByText('Nenhuma máquina cadastrada.')
    expect(screen.queryByRole('button', { name: 'Nova máquina' })).toBeNull()
    cleanup()
    await renderResources(<JobFunctionsScreen />, { permissions: AUDITOR })
    await screen.findByText('Nenhuma função cadastrada.')
    expect(screen.queryByRole('button', { name: 'Nova função' })).toBeNull()
    cleanup()
    await renderResources(<EmployeesScreen />, { permissions: AUDITOR, employeeGateway })
    expect(await screen.findByRole('heading', NO_PERMISSION)).toBeTruthy()
    expect(employeeGateway.calls.list).toHaveLength(0)
  })

  it('auditor vê as taxas do centro sem incluir nem cancelar', async () => {
    resetNavigation(navigation, { centroId: WORK_CENTER_ID })
    const future = laborRate({ id: 'f', effectiveFrom: '2027-01-01' })
    await renderResources(<WorkCenterDetailScreen />, {
      permissions: AUDITOR,
      workCenterGateway: createFakeWorkCenterGateway({
        get: okResult(workCenter()),
        listLaborRates: (_id, page) => paginate([future])(page),
      }),
    })
    await screen.findByRole('table', { name: 'Histórico de taxas' })
    expect(screen.queryByRole('button', { name: 'Incluir taxa' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Cancelar taxa/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
  })

  it('catalog_manager vê a mensagem de permissão e nada é consultado', async () => {
    const workCenterGateway = createFakeWorkCenterGateway()
    const machineGateway = createFakeMachineGateway()
    const jobFunctionGateway = createFakeJobFunctionGateway()
    const employeeGateway = createFakeEmployeeGateway()
    const gateways = { workCenterGateway, machineGateway, jobFunctionGateway, employeeGateway }
    for (const ui of [
      <WorkCentersScreen key="c" />,
      <MachinesScreen key="m" />,
      <JobFunctionsScreen key="f" />,
      <EmployeesScreen key="e" />,
    ]) {
      await renderResources(ui, { permissions: CATALOG_MANAGER, ...gateways })
      expect(await screen.findByRole('heading', NO_PERMISSION)).toBeTruthy()
      cleanup()
    }
    for (const gateway of [
      workCenterGateway,
      machineGateway,
      jobFunctionGateway,
      employeeGateway,
    ]) {
      expect(gateway.calls.list).toHaveLength(0)
    }
  })

  it('só resources.employees.read: colaboradores abrem e centros, máquinas e funções não', async () => {
    const workCenterGateway = createFakeWorkCenterGateway()
    await renderResources(<EmployeesScreen />, { permissions: ONLY_EMPLOYEES })
    expect(await screen.findByRole('heading', { name: 'Colaboradores' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Novo colaborador' })).toBeNull()
    cleanup()
    await renderResources(<WorkCentersScreen />, { permissions: ONLY_EMPLOYEES, workCenterGateway })
    expect(await screen.findByRole('heading', NO_PERMISSION)).toBeTruthy()
    expect(workCenterGateway.calls.list).toHaveLength(0)
  })

  it('resources.read sem inventory.costs.read: nenhuma taxa é mostrada nem consultada', async () => {
    resetNavigation(navigation, { centroId: WORK_CENTER_ID })
    const workCenterGateway = createFakeWorkCenterGateway({ get: okResult(workCenter()) })
    await renderResources(<WorkCenterDetailScreen />, {
      permissions: NO_COSTS,
      workCenterGateway,
    })
    await screen.findByRole('heading', { level: 1, name: 'Costura' })
    expect(screen.queryByRole('heading', { name: 'Taxa de mão de obra' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Incluir taxa' })).toBeNull()
    expect(workCenterGateway.calls.listLaborRates).toHaveLength(0)
    expect(workCenterGateway.calls.getEffectiveLaborRate).toHaveLength(0)
  })
})
