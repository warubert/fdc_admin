// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import {
  createFakeMaterialGateway,
  material,
  MATERIAL_ID,
  okResult as materialOk,
} from '../../materials/application/testing/fakeMaterialGateway'
import {
  createFakeProductionGateway,
  okResult as productionOk,
} from '../../production/application/testing/fakeProductionGateway'
import { inProgressOrder, ORDER_ID } from '../../production/application/testing/productionFixtures'
import {
  ALL,
  renderProduction,
  resetNavigation,
  type ProductionNavigation,
} from '../../production/ui/testing/renderProduction'
import {
  createFakeEmployeeGateway,
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  employee,
  EMPLOYEE_ID,
  machine,
  MACHINE_ID,
  okResult as resourceOk,
  workCenter,
  WORK_CENTER_ID,
} from '../../resources/application/testing/fakeResourceGateways'
import type { Result } from '../application/ports'
import {
  actualCost,
  components,
  costLine,
  variance,
} from '../application/testing/actualCostFixtures'
import {
  createFakeActualCostGateway,
  failResult,
  okResult,
} from '../application/testing/fakeActualCostGateway'
import type { ActualCost } from '../domain/actualCost'
import { OrderCostScreen } from './OrderCostScreen'

const navigation = vi.hoisted((): ProductionNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/producao',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { ordemId: ORDER_ID }))
afterEach(cleanup)

const PERMISSIONS = [...ALL, 'costing.read']
const UNKNOWN_ID = '99999999-0000-4000-8000-000000000000'

const issue = (code: string, referenceId: string | null, sourceId = code) => ({
  code: code as ActualCost['issues'][number]['code'],
  sourceId,
  referenceId,
  workDate: '2026-12-20',
})

const fullCost = () =>
  actualCost({
    lines: [
      costLine({ materialId: MATERIAL_ID, overPlannedQuantity: '0.500000' }),
      costLine({
        sourceId: 'l2',
        component: 'labor',
        sourceKind: 'labor_entry',
        materialId: null,
        baseQuantity: null,
        employeeId: EMPLOYEE_ID,
        hours: '1.500000',
        rate: '20.000000',
        value: '30.000000',
        isRework: true,
      }),
      costLine({
        sourceId: 'l3',
        component: 'machine',
        sourceKind: 'machine_entry',
        materialId: null,
        baseQuantity: null,
        machineId: MACHINE_ID,
        hours: '1.000000',
        rate: null,
        value: null,
      }),
    ],
  })

function gateways(cost: ActualCost = fullCost()) {
  return {
    productionGateway: createFakeProductionGateway({
      getOrder: productionOk(inProgressOrder()),
    }),
    actualCostGateway: createFakeActualCostGateway({
      getActualCost: okResult(cost),
      getVariance: okResult(variance()),
    }),
    materialGateway: createFakeMaterialGateway({
      list: materialOk([material({ name: 'Algodão', baseUnit: 'm' })]),
    }),
    workCenterGateway: createFakeWorkCenterGateway({
      list: resourceOk([workCenter({ code: 'CT1', name: 'Costura' })]),
    }),
    machineGateway: createFakeMachineGateway({
      list: resourceOk([machine({ code: 'MQ1', name: 'Reta' })]),
    }),
    employeeGateway: createFakeEmployeeGateway({
      list: resourceOk([employee({ id: EMPLOYEE_ID, name: 'Maria Souza' })]),
    }),
  }
}

const costSection = async () => within(await screen.findByRole('region', { name: 'Custo real' }))

describe('OrderCostScreen — custo real', () => {
  it('mostra o custo provisório com resumo e composição exatos', async () => {
    await renderProduction(<OrderCostScreen />, { permissions: PERMISSIONS, ...gateways() })
    const section = await costSection()
    expect(await section.findByText('Provisório — recalculado a cada consulta')).toBeTruthy()
    expect(section.queryByText('Custo incompleto')).toBeNull()
    const summary = within(section.getByRole('list', { name: 'Resumo do custo' }))
    expect(summary.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Peças boas: 8',
      'Peças refugadas: 1',
      'Custo total: R$ 87,087500',
      'Custo por peça: R$ 10,885938',
      'Retrabalho (informativo): R$ 1,250000',
    ])
    const composition = within(section.getByRole('table', { name: 'Composição' }))
    expect(composition.getByRole('row', { name: /Overhead R\$ 9,587500/ })).toBeTruthy()
    expect(composition.getByRole('row', { name: /Total R\$ 87,087500/ })).toBeTruthy()
  })

  it('linha de material não tem taxa horária: mostra "—", não "Indisponível"', async () => {
    const cost = actualCost({ lines: [costLine({ rate: null, value: null })] })
    await renderProduction(<OrderCostScreen />, { permissions: PERMISSIONS, ...gateways(cost) })
    const section = await costSection()
    const table = within(await section.findByRole('table', { name: 'Linhas do custo' }))
    const cells = within(table.getAllByRole('row')[1])
      .getAllByRole('cell')
      .map((cell) => cell.textContent)
    expect(cells.slice(5, 7)).toEqual(['—', 'Indisponível'])
  })

  it('mostra o custo congelado com data e hora no fuso da loja', async () => {
    const cost = actualCost({ isProvisional: false, frozenAt: '2026-12-21T12:30:00Z' })
    await renderProduction(<OrderCostScreen />, { permissions: PERMISSIONS, ...gateways(cost) })
    const section = await costSection()
    expect(await section.findByText('Congelado em 21/12/2026, 09:30')).toBeTruthy()
  })

  it('nulos são "Indisponível", nunca zero, e o custo incompleto é sinalizado', async () => {
    const cost = actualCost({
      isComplete: false,
      goodQuantity: 0,
      unitCost: null,
      reworkCost: null,
      components: components({ labor: null, total: null }),
    })
    await renderProduction(<OrderCostScreen />, { permissions: PERMISSIONS, ...gateways(cost) })
    const section = await costSection()
    expect(await section.findByText('Custo incompleto')).toBeTruthy()
    expect(section.getByRole('row', { name: /Mão de obra Indisponível/ })).toBeTruthy()
    expect(section.getByRole('row', { name: /Total Indisponível/ })).toBeTruthy()
    expect(
      within(section.getByRole('list', { name: 'Resumo do custo' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'Peças boas: 0',
      'Peças refugadas: 1',
      'Custo total: Indisponível',
      'Custo por peça: Indisponível',
      'Retrabalho (informativo): Indisponível',
    ])
    expect(section.queryByText('R$ 0,00')).toBeNull()
  })

  it('com zero peças boas o total continua visível e o custo por peça é indisponível', async () => {
    const cost = actualCost({ goodQuantity: 0, unitCost: null })
    await renderProduction(<OrderCostScreen />, { permissions: PERMISSIONS, ...gateways(cost) })
    const section = await costSection()
    expect(await section.findByText('Custo por peça:', { exact: false })).toBeTruthy()
    const items = within(section.getByRole('list', { name: 'Resumo do custo' }))
      .getAllByRole('listitem')
      .map((item) => item.textContent)
    expect(items).toContain('Custo total: R$ 87,087500')
    expect(items).toContain('Custo por peça: Indisponível')
  })

  it('lista as pendências com nomes e data, uma por origem, e liga o overhead', async () => {
    const cost = actualCost({
      isComplete: false,
      issues: [
        issue('material_without_cost', MATERIAL_ID),
        issue('labor_rate_missing', WORK_CENTER_ID),
        issue('labor_rate_missing', WORK_CENTER_ID),
        issue('machine_rate_missing', MACHINE_ID),
        issue('overhead_rate_missing', null),
      ],
    })
    await renderProduction(<OrderCostScreen />, { permissions: PERMISSIONS, ...gateways(cost) })
    const section = await costSection()
    const list = within(await section.findByRole('list', { name: 'Pendências' }))
    expect(await list.findByText('Material sem custo: Algodão.')).toBeTruthy()
    expect(
      list.getByText('Falta taxa de mão de obra no centro CT1 — Costura em 20/12/2026.'),
    ).toBeTruthy()
    expect(list.getByText('Falta taxa da máquina MQ1 — Reta em 20/12/2026.')).toBeTruthy()
    expect(list.getByText('Falta taxa de overhead vigente em 20/12/2026.')).toBeTruthy()
    expect(list.getAllByRole('listitem')).toHaveLength(4)
    expect(list.getByRole('link', { name: 'Taxa de overhead' }).getAttribute('href')).toBe(
      '/custos/overhead',
    )
  })

  it('mostra as linhas com nomes, quantidades, horas, taxa e retrabalho', async () => {
    await renderProduction(<OrderCostScreen />, { permissions: PERMISSIONS, ...gateways() })
    const section = await costSection()
    const table = within(await section.findByRole('table', { name: 'Linhas do custo' }))
    expect(await table.findByText('Maria Souza')).toBeTruthy()
    expect(await table.findByText('Algodão')).toBeTruthy()
    expect(table.getByText('MQ1 — Reta')).toBeTruthy()
    const rows = table.getAllByRole('row').slice(1)
    const cells = (row: HTMLElement) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
    expect(cells(rows[0])).toEqual([
      'Materiais diretos',
      'Consumo',
      'Algodão',
      '1,5 m (acima do planejado: 0,5 m)',
      '20/12/2026',
      'R$ 26,666667',
      'R$ 40,000000',
      '—',
    ])
    expect(cells(rows[1])).toEqual([
      'Mão de obra',
      'Mão de obra',
      'Maria Souza',
      '1,5 h',
      '20/12/2026',
      'R$ 20,000000',
      'R$ 30,000000',
      'Sim',
    ])
    expect(cells(rows[2]).slice(5, 7)).toEqual(['Indisponível', 'Indisponível'])
  })

  it('sem resources.employees.read: "Colaborador oculto" e nenhuma consulta', async () => {
    const all = gateways()
    await renderProduction(<OrderCostScreen />, {
      permissions: PERMISSIONS.filter((item) => item !== 'resources.employees.read'),
      ...all,
    })
    const section = await costSection()
    expect(await section.findByText('Colaborador oculto')).toBeTruthy()
    expect(all.employeeGateway.calls.list).toHaveLength(0)
  })

  it('referências sem nome têm rótulo neutro e nenhum id aparece', async () => {
    const cost = actualCost({
      lines: [costLine({ materialId: UNKNOWN_ID })],
      issues: [issue('machine_rate_missing', UNKNOWN_ID, UNKNOWN_ID)],
    })
    const { container } = await renderProduction(<OrderCostScreen />, {
      permissions: PERMISSIONS,
      ...gateways(cost),
    })
    const section = await costSection()
    const table = within(await section.findByRole('table', { name: 'Linhas do custo' }))
    expect(table.getByText('Material não identificado')).toBeTruthy()
    expect(section.getByText(/Máquina não identificada/)).toBeTruthy()
    expect(container.textContent).not.toContain(UNKNOWN_ID)
  })

  it('sem linhas mostra o vazio', async () => {
    await renderProduction(<OrderCostScreen />, {
      permissions: PERMISSIONS,
      ...gateways(actualCost({ lines: [] })),
    })
    const section = await costSection()
    expect(await section.findByText('Nenhum lançamento de custo ainda.')).toBeTruthy()
  })

  it('not_started é informativo, nas duas seções e sem "Tentar de novo"', async () => {
    const all = gateways()
    all.actualCostGateway.respond('getActualCost', failResult('conflict', 'not_started'))
    all.actualCostGateway.respond('getVariance', failResult('conflict', 'not_started'))
    await renderProduction(<OrderCostScreen />, { permissions: PERMISSIONS, ...all })
    expect(
      await screen.findAllByText('Esta ordem ainda não foi iniciada e não tem custo real.'),
    ).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('falha oferece "Tentar de novo" e só consulta ao clicar', async () => {
    const all = gateways()
    all.actualCostGateway.respond('getActualCost', failResult('unavailable'))
    const { user } = await renderProduction(<OrderCostScreen />, {
      permissions: PERMISSIONS,
      ...all,
    })
    const section = await costSection()
    const retry = await section.findByRole('button', { name: 'Tentar de novo' })
    expect(section.getByRole('alert').textContent).toMatch(/indisponível/)
    expect(all.actualCostGateway.calls.getActualCost).toHaveLength(1)
    all.actualCostGateway.respond('getActualCost', okResult(actualCost()))
    await user.click(retry)
    expect(await section.findByText('Provisório — recalculado a cada consulta')).toBeTruthy()
    expect(all.actualCostGateway.calls.getActualCost).toHaveLength(2)
    expect(all.actualCostGateway.calls.getVariance).toHaveLength(1)
  })

  it('404 mostra "Ordem não encontrada."', async () => {
    const all = gateways()
    all.actualCostGateway.respond('getActualCost', failResult('not_found'))
    await renderProduction(<OrderCostScreen />, { permissions: PERMISSIONS, ...all })
    const section = await costSection()
    expect(await section.findByText('Ordem não encontrada.')).toBeTruthy()
  })

  it('mostra o carregamento', async () => {
    const all = gateways()
    const slow = deferred<Result<ActualCost>>()
    all.actualCostGateway.respond('getActualCost', () => slow.promise)
    await renderProduction(<OrderCostScreen />, { permissions: PERMISSIONS, ...all })
    expect(await screen.findByText('Carregando custo real…')).toBeTruthy()
  })
})
