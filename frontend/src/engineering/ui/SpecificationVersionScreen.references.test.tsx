// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { okResult as catalogOk } from '../../catalog/application/testing/fakeCategoryGateway'
import {
  createFakeMaterialGateway,
  material,
} from '../../materials/application/testing/fakeMaterialGateway'
import {
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  okResult as resourceOk,
  workCenter,
} from '../../resources/application/testing/fakeResourceGateways'
import {
  CENTER_A,
  createFakeSpecificationGateway,
  item,
  MATERIAL_A,
  okResult,
  operation,
  VERSION_ID,
  version,
} from '../application/testing/fakeSpecificationGateway'
import { SpecificationVersionScreen } from './SpecificationVersionScreen'
import {
  READ,
  renderEngineering,
  resetNavigation,
  type EngineeringNavigation,
} from './testing/renderEngineering'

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

function setup(permissions: string[]) {
  const materialGateway = createFakeMaterialGateway({
    list: catalogOk([material({ id: MATERIAL_A, name: 'Tecido algodão' })]),
  })
  const workCenterGateway = createFakeWorkCenterGateway({
    list: resourceOk([workCenter({ id: CENTER_A, code: 'COST', name: 'Costura' })]),
  })
  const machineGateway = createFakeMachineGateway()
  return renderEngineering(<SpecificationVersionScreen />, {
    permissions,
    materialGateway,
    workCenterGateway,
    machineGateway,
    specificationGateway: createFakeSpecificationGateway({
      getVersion: okResult(
        version({
          id: VERSION_ID,
          status: 'approved',
          items: [item()],
          operations: [operation()],
        }),
      ),
      getCurrent: okResult(null),
    }),
  }).then((rendered) => ({ ...rendered, materialGateway, workCenterGateway, machineGateway }))
}

describe('SpecificationVersionScreen — índices de referência', () => {
  it('sem materials.read nem resources.read não consulta os índices e abrevia os ids', async () => {
    const { materialGateway, workCenterGateway, machineGateway } = await setup(READ)
    expect(await screen.findByText('33333333 (não carregado)')).toBeTruthy()
    expect(screen.getByText('55555555 (não carregado)')).toBeTruthy()
    expect(materialGateway.calls.list).toHaveLength(0)
    expect(workCenterGateway.calls.list).toHaveLength(0)
    expect(machineGateway.calls.list).toHaveLength(0)
  })

  it('com materials.read consulta só os materiais', async () => {
    const { materialGateway, workCenterGateway, machineGateway } = await setup([
      ...READ,
      'materials.read',
    ])
    expect(await screen.findByText('Tecido algodão')).toBeTruthy()
    expect(screen.getByText('55555555 (não carregado)')).toBeTruthy()
    expect(materialGateway.calls.list).toHaveLength(1)
    expect(workCenterGateway.calls.list).toHaveLength(0)
    expect(machineGateway.calls.list).toHaveLength(0)
  })

  it('com resources.read consulta centros e máquinas', async () => {
    const { materialGateway, workCenterGateway, machineGateway } = await setup([
      ...READ,
      'resources.read',
    ])
    expect(await screen.findByText('COST — Costura')).toBeTruthy()
    expect(materialGateway.calls.list).toHaveLength(0)
    expect(workCenterGateway.calls.list).toHaveLength(1)
    expect(machineGateway.calls.list).toHaveLength(1)
  })
})
