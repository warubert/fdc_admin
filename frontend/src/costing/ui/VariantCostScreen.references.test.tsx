// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { okResult as catalogOk } from '../../catalog/application/testing/fakeCategoryGateway'
import {
  createFakeMaterialGateway,
  material,
} from '../../materials/application/testing/fakeMaterialGateway'
import {
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  machine,
  okResult as resourceOk,
  workCenter,
} from '../../resources/application/testing/fakeResourceGateways'
import {
  incompleteEstimate,
  MACHINE_ID,
  MATERIAL_ID,
  variantCost,
  WORK_CENTER_ID,
} from '../application/testing/costingFixtures'
import {
  createFakeVariantCostGateway,
  okResult,
} from '../application/testing/fakeVariantCostGateway'
import { VariantCostScreen } from './VariantCostScreen'
import {
  COSTING_READ,
  renderCosting,
  resetNavigation,
  type CostingNavigation,
} from './testing/renderCosting'

const navigation = vi.hoisted((): CostingNavigation => ({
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

beforeEach(() => resetNavigation(navigation))
afterEach(cleanup)

const withMachinePendency = () =>
  variantCost({
    estimate: incompleteEstimate({
      pendencies: [
        {
          kind: 'material_without_cost',
          materialId: MATERIAL_ID,
          workCenterId: null,
          machineId: null,
        },
        {
          kind: 'labor_rate_missing',
          materialId: null,
          workCenterId: WORK_CENTER_ID,
          machineId: null,
        },
        {
          kind: 'machine_rate_missing',
          materialId: null,
          workCenterId: WORK_CENTER_ID,
          machineId: MACHINE_ID,
        },
      ],
    }),
  })

function setup(permissions: string[]) {
  const materialGateway = createFakeMaterialGateway({
    list: catalogOk([material({ id: MATERIAL_ID, name: 'Tecido algodão' })]),
  })
  const workCenterGateway = createFakeWorkCenterGateway({
    list: resourceOk([workCenter({ id: WORK_CENTER_ID, code: 'COST', name: 'Costura' })]),
  })
  const machineGateway = createFakeMachineGateway({
    list: resourceOk([
      machine({ id: MACHINE_ID, code: 'M-01', name: 'Overlock', workCenterId: WORK_CENTER_ID }),
    ]),
  })
  return renderCosting(<VariantCostScreen />, {
    permissions,
    materialGateway,
    workCenterGateway,
    machineGateway,
    variantCostGateway: createFakeVariantCostGateway({
      getVariantCost: okResult(withMachinePendency()),
    }),
  }).then((rendered) => ({ ...rendered, materialGateway, workCenterGateway, machineGateway }))
}

describe('VariantCostScreen — nomes na composição', () => {
  it('com materials.read e resources.read mostra nomes na tabela e nas pendências', async () => {
    const { materialGateway, workCenterGateway, machineGateway } = await setup([
      ...COSTING_READ,
      'materials.read',
      'resources.read',
    ])
    const items = await screen.findByRole('table', { name: 'Materiais e embalagens' })
    expect(await within(items).findByText('Tecido algodão')).toBeTruthy()
    const operations = screen.getByRole('table', { name: 'Operações' })
    expect(await within(operations).findByText('COST — Costura')).toBeTruthy()
    expect(within(operations).getByText('M-01 — Overlock')).toBeTruthy()
    const list = screen.getByRole('list', { name: 'Pendências' })
    expect(within(list).getByText('Material Tecido algodão sem custo médio')).toBeTruthy()
    expect(
      within(list).getByText('Centro COST — Costura sem taxa de mão de obra vigente'),
    ).toBeTruthy()
    expect(within(list).getByText('Máquina M-01 — Overlock sem taxa vigente')).toBeTruthy()
    expect(materialGateway.calls.list).toHaveLength(1)
    expect(workCenterGateway.calls.list).toHaveLength(1)
    expect(machineGateway.calls.list).toHaveLength(1)
  })

  it('sem materials.read nem resources.read não consulta os índices e abrevia os ids', async () => {
    const { materialGateway, workCenterGateway, machineGateway } = await setup(COSTING_READ)
    const list = await screen.findByRole('list', { name: 'Pendências' })
    expect(within(list).getByText('Material 55555555 (não carregado) sem custo médio')).toBeTruthy()
    expect(
      within(list).getByText('Centro 66666666 (não carregado) sem taxa de mão de obra vigente'),
    ).toBeTruthy()
    expect(within(list).getByText('Máquina 77777777 (não carregado) sem taxa vigente')).toBeTruthy()
    expect(materialGateway.calls.list).toHaveLength(0)
    expect(workCenterGateway.calls.list).toHaveLength(0)
    expect(machineGateway.calls.list).toHaveLength(0)
  })

  it('com materials.read consulta só os materiais', async () => {
    const { materialGateway, workCenterGateway, machineGateway } = await setup([
      ...COSTING_READ,
      'materials.read',
    ])
    const items = await screen.findByRole('table', { name: 'Materiais e embalagens' })
    expect(await within(items).findByText('Tecido algodão')).toBeTruthy()
    expect(materialGateway.calls.list).toHaveLength(1)
    expect(workCenterGateway.calls.list).toHaveLength(0)
    expect(machineGateway.calls.list).toHaveLength(0)
  })
})
