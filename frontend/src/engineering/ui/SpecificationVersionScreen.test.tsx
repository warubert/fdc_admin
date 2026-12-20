// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { okResult as catalogOk } from '../../catalog/application/testing/fakeCategoryGateway'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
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
  CENTER_A,
  createFakeSpecificationGateway,
  failResult,
  item,
  MACHINE_A,
  MATERIAL_A,
  MATERIAL_B,
  okResult,
  operation,
  summary,
  VERSION_ID,
  version,
} from '../application/testing/fakeSpecificationGateway'
import { SpecificationVersionScreen } from './SpecificationVersionScreen'
import {
  ALL,
  PRODUCT_ID,
  READ,
  renderEngineering,
  resetNavigation,
  VARIANT_ID,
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

const approved = version({
  id: VERSION_ID,
  versionNumber: 2,
  status: 'approved',
  origin: 'revision',
  sourceVersionId: 'aaaaaaaa-0000-4000-8000-000000000001',
  notes: 'Tecido novo',
  approvedAt: '2026-12-10T15:00:00Z',
  items: [
    item({
      position: 2,
      materialId: MATERIAL_B,
      kind: 'packaging',
      quantity: '1.000000',
      unit: 'unit',
      baseUnit: 'unit',
      baseQuantity: '1.000000',
      plannedLossPercent: '0.0000',
      grossBaseQuantity: '1.000000',
    }),
    item({ position: 1 }),
  ],
  operations: [
    operation({ sequence: 20, name: 'Costura', machineId: MACHINE_A }),
    operation({ sequence: 10, name: 'Corte', machineId: null }),
  ],
})

function gateways(overrides: Partial<Parameters<typeof createFakeSpecificationGateway>[0]> = {}) {
  return {
    specificationGateway: createFakeSpecificationGateway({
      getVersion: okResult(approved),
      getCurrent: okResult(approved),
      listVersions: okResult([summary({ id: VERSION_ID, versionNumber: 2, status: 'approved' })]),
      ...overrides,
    }),
    materialGateway: createFakeMaterialGateway({
      list: catalogOk([
        material({ id: MATERIAL_A, name: 'Tecido algodão' }),
        material({ id: MATERIAL_B, name: 'Caixa', status: 'inactive' }),
      ]),
    }),
    workCenterGateway: createFakeWorkCenterGateway({
      list: resourceOk([workCenter({ id: CENTER_A, code: 'COST', name: 'Costura' })]),
    }),
    machineGateway: createFakeMachineGateway({
      list: resourceOk([
        machine({ id: MACHINE_A, code: 'RT1', name: 'Reta 1', workCenterId: CENTER_A }),
      ]),
    }),
  }
}

const render = (options: Parameters<typeof renderEngineering>[1] = {}) =>
  renderEngineering(<SpecificationVersionScreen />, { ...gateways(), permissions: ALL, ...options })

describe('SpecificationVersionScreen — leitura', () => {
  it('mostra cabeçalho, estado, origem, observação e instantes', async () => {
    await render({ permissions: READ.concat('materials.read', 'resources.read') })
    expect(await screen.findByRole('heading', { level: 1, name: 'Versão 2' })).toBeTruthy()
    expect(await screen.findByText('Aprovada — vigente')).toBeTruthy()
    expect(screen.getByText('Revisão')).toBeTruthy()
    expect(screen.getByText('Tecido novo')).toBeTruthy()
    expect(
      screen.getByText(formatOccurredAt('2026-12-10T15:00:00Z'), { exact: false }),
    ).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar à ficha técnica' }).getAttribute('href')).toBe(
      `/produtos/${PRODUCT_ID}/variantes/${VARIANT_ID}/ficha-tecnica`,
    )
    expect(screen.getByRole('link', { name: /versão de origem/i }).getAttribute('href')).toBe(
      `/produtos/${PRODUCT_ID}/variantes/${VARIANT_ID}/ficha-tecnica/aaaaaaaa-0000-4000-8000-000000000001`,
    )
  })

  it('aprovada que não é a vigente mostra só "Aprovada"', async () => {
    const other = version({
      id: 'cccccccc-0000-4000-8000-000000000009',
      versionNumber: 3,
      status: 'approved',
    })
    await render({
      ...gateways({ getCurrent: okResult(other), getVersion: okResult(approved) }),
      permissions: READ,
    })
    expect(await screen.findByText('Aprovada')).toBeTruthy()
    expect(screen.queryByText('Aprovada — vigente')).toBeNull()
  })

  it('lista itens em ordem de posição com valores do servidor e referências', async () => {
    await render()
    const table = await screen.findByRole('table', { name: 'Itens' })
    await waitFor(() => expect(within(table).getByText('Tecido algodão')).toBeTruthy())
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getByText('Tecido algodão')).toBeTruthy()
    expect(within(rows[0]).getByText('Material direto')).toBeTruthy()
    expect(within(rows[0]).getAllByText('1,5 m').length).toBeGreaterThan(0)
    expect(within(rows[0]).getByText('5 %')).toBeTruthy()
    expect(within(rows[0]).getByText('1,575 m')).toBeTruthy()
    expect(within(rows[1]).getByText('Caixa (inativo)')).toBeTruthy()
    expect(within(rows[1]).getByText('Embalagem de fabricação')).toBeTruthy()
    for (const cell of within(table).getAllByRole('cell')) {
      expect(cell.getAttribute('data-label')).toBeTruthy()
    }
  })

  it('lista operações em ordem de sequência; sem máquina mostra "—"', async () => {
    await render()
    const table = await screen.findByRole('table', { name: 'Operações' })
    await waitFor(() => expect(within(table).getAllByText('COST — Costura').length).toBe(2))
    const rows = within(table).getAllByRole('row').slice(1)
    expect(within(rows[0]).getByText('Corte')).toBeTruthy()
    expect(within(rows[0]).getByText('—')).toBeTruthy()
    expect(within(rows[1]).getByText('Costura')).toBeTruthy()
    expect(within(rows[1]).getByText('RT1 — Reta 1')).toBeTruthy()
    expect(within(rows[1]).getByText('5 min')).toBeTruthy()
    expect(within(rows[1]).getByText('1,5 min')).toBeTruthy()
  })

  it('referência fora do índice aparece como "(não carregado)"', async () => {
    const all = gateways()
    all.materialGateway.respond('list', catalogOk([]))
    await render(all)
    expect(await screen.findByText('33333333 (não carregado)')).toBeTruthy()
  })

  it('índice truncado mostra aviso', async () => {
    const all = gateways()
    all.materialGateway.respond('list', ({ limit, offset }) =>
      catalogOk(
        Array.from({ length: limit }, (_, index) =>
          material({
            id: `dddddddd-0000-4000-8000-${String(offset + index).padStart(12, '0')}`,
            name: `M ${offset + index}`,
          }),
        ),
      ),
    )
    await render(all)
    expect(await screen.findByText('Nem todos os materiais foram carregados.')).toBeTruthy()
  })

  it('versão vazia mostra "Nenhum item." e "Nenhuma operação."', async () => {
    await render(
      gateways({ getVersion: okResult(version({ id: VERSION_ID, status: 'obsolete' })) }),
    )
    expect(await screen.findByText('Nenhum item.')).toBeTruthy()
    expect(screen.getByText('Nenhuma operação.')).toBeTruthy()
  })

  it('aprovada e obsoleta são somente leitura, com a nota de imutabilidade', async () => {
    await render()
    await screen.findByRole('heading', { name: 'Versão 2' })
    expect(
      screen.getByText('Versões aprovadas e obsoletas não mudam. Para alterar, crie uma revisão.'),
    ).toBeTruthy()
    for (const name of [/Editar/, /Remover/, /Adicionar/, /Aprovar$/, /Excluir/]) {
      expect(screen.queryByRole('button', { name })).toBeNull()
    }
  })

  it('versão de outra variante não está disponível', async () => {
    await render(
      gateways({
        getVersion: okResult(
          version({ id: VERSION_ID, variantId: 'eeeeeeee-0000-4000-8000-000000000001' }),
        ),
      }),
    )
    expect(await screen.findByText('Esta versão não está disponível.')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('versão inexistente (404) não está disponível', async () => {
    await render(gateways({ getVersion: failResult('not_found') }))
    expect(await screen.findByText('Esta versão não está disponível.')).toBeTruthy()
  })

  it('falha de carregamento oferece "Tentar de novo"', async () => {
    const all = gateways({ getVersion: failResult('network') })
    const { user } = await render(all)
    const retry = await screen.findByRole('button', { name: 'Tentar de novo' })
    all.specificationGateway.respond('getVersion', okResult(approved))
    await user.click(retry)
    expect(await screen.findByRole('heading', { name: 'Versão 2' })).toBeTruthy()
  })

  it('id de versão fora do formato não consulta nada', async () => {
    resetNavigation(navigation, { versaoId: 'abc' })
    const all = gateways()
    await render(all)
    expect(await screen.findByText('Esta versão não está disponível.')).toBeTruthy()
    expect(all.specificationGateway.calls.getVersion).toHaveLength(0)
  })
})
