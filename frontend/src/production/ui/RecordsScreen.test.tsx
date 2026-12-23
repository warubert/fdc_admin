// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeMaterialGateway,
  materialDetails,
  material,
  okResult as materialOk,
} from '../../materials/application/testing/fakeMaterialGateway'
import {
  createFakeEmployeeGateway,
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  employee,
  machine,
  okResult as resourceOk,
  workCenter,
} from '../../resources/application/testing/fakeResourceGateways'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import {
  createFakeProductionGateway,
  failResult,
  okResult,
} from '../application/testing/fakeProductionGateway'
import {
  consumption,
  EMPLOYEE_ID,
  inProgressOrder,
  labor,
  loss,
  machineEntry,
  MACHINE_ID,
  OPERATION_ID,
  ORDER_ID,
  scrap,
  WORK_CENTER_ID,
} from '../application/testing/productionFixtures'
import { RecordsScreen } from './RecordsScreen'
import {
  ALL,
  MANAGE,
  renderProduction,
  resetNavigation,
  type ProductionNavigation,
} from './testing/renderProduction'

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

const resourceGateways = () => ({
  materialGateway: createFakeMaterialGateway({
    list: materialOk([material({ name: 'Tecido algodão' })]),
    get: materialOk(
      materialDetails({}, [
        { unitCode: 'm', baseUnit: 'm', factorToBase: '1.000000' },
        { unitCode: 'cm', baseUnit: 'm', factorToBase: '0.010000' },
      ]),
    ),
  }),
  workCenterGateway: createFakeWorkCenterGateway({
    list: resourceOk([workCenter({ id: WORK_CENTER_ID, code: 'CORTE', name: 'Corte' })]),
  }),
  machineGateway: createFakeMachineGateway({
    list: resourceOk([
      machine({ id: MACHINE_ID, code: 'M1', name: 'Máquina A', workCenterId: WORK_CENTER_ID }),
      machine({
        id: '0a1b2c3d-0000-4000-8000-0000000000d2',
        code: 'M2',
        name: 'Máquina B',
        workCenterId: '0a1b2c3d-0000-4000-8000-0000000000c2',
      }),
    ]),
  }),
  employeeGateway: createFakeEmployeeGateway({
    list: resourceOk([employee({ id: EMPLOYEE_ID, name: 'Maria Souza' })]),
  }),
})

const gateway = (overrides = {}) =>
  createFakeProductionGateway({
    getOrder: okResult(inProgressOrder()),
    ...overrides,
  })

const region = async (name: string) => within(await screen.findByRole('region', { name }))

describe('RecordsScreen — listas', () => {
  it('mostra as cinco seções com os dados de cada tipo', async () => {
    const productionGateway = gateway({
      listRecords: (_id: string, kind: string) =>
        okResult(
          {
            consumption: [consumption({ reason: 'Sobra' })],
            loss: [loss()],
            labor: [labor({ hasRate: false }), labor({ id: 'labor-com-taxa', hasRate: true })],
            machine: [machineEntry()],
            scrap: [scrap({ reversal: { at: '2026-12-22T10:00:00Z', reason: 'Lançado errado' } })],
          }[kind as 'consumption'] as never,
        ),
    })
    await renderProduction(<RecordsScreen />, {
      productionGateway,
      permissions: ALL,
      ...resourceGateways(),
    })
    const consumptionSection = await region('Consumo de material')
    expect(await consumptionSection.findByText('Sobra')).toBeTruthy()
    expect(consumptionSection.getByText('Tecido algodão')).toBeTruthy()
    expect(consumptionSection.getAllByText('0,5', { selector: 'td' }).length).toBe(2)

    expect(await (await region('Perda de material')).findByText('Rasgou')).toBeTruthy()
    const labourSection = await region('Mão de obra')
    expect((await labourSection.findAllByText('Maria Souza')).length).toBe(2)
    expect(labourSection.getByText('Sem taxa vigente')).toBeTruthy()
    // PB-003 da etapa 15: com taxa vigente a coluna diz isso, em vez de "—".
    expect(labourSection.getByText('Com taxa vigente')).toBeTruthy()
    expect(labourSection.getAllByText('21/12/2026').length).toBe(2)
    expect(await (await region('Máquina')).findByText(/Máquina A/)).toBeTruthy()
    const scrapSection = await region('Refugo')
    expect(await scrapSection.findByText('Sem operação')).toBeTruthy()
    expect(
      scrapSection.getByText(
        `Estornado em ${formatOccurredAt('2026-12-22T10:00:00Z')}: Lançado errado`,
      ),
    ).toBeTruthy()
    expect(scrapSection.queryByRole('button', { name: /Estornar/ })).toBeNull()
    expect(document.body.textContent).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/)
  })

  it('lista vazia e falha por seção', async () => {
    const productionGateway = gateway({
      listRecords: (_id: string, kind: string) =>
        kind === 'loss' ? failResult('unavailable') : okResult([]),
    })
    await renderProduction(<RecordsScreen />, { productionGateway, permissions: ALL })
    expect(await (await region('Consumo de material')).findByText('Nenhum registro.')).toBeTruthy()
    const lossSection = await region('Perda de material')
    expect(await lossSection.findByRole('alert')).toBeTruthy()
    expect(lossSection.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy()
  })
})

describe('RecordsScreen — permissões e estado', () => {
  it('"Registrar …" só com a ordem em produção e production.manage', async () => {
    await renderProduction(<RecordsScreen />, { productionGateway: gateway(), permissions: ALL })
    for (const name of [
      'Registrar consumo',
      'Registrar perda',
      'Registrar mão de obra',
      'Registrar máquina',
      'Registrar refugo',
    ]) {
      expect(await screen.findByRole('button', { name })).toBeTruthy()
    }
    cleanup()
    await renderProduction(<RecordsScreen />, {
      productionGateway: gateway({ getOrder: okResult(inProgressOrder({ status: 'paused' })) }),
      permissions: ALL,
    })
    await screen.findByRole('region', { name: 'Refugo' })
    expect(screen.queryByRole('button', { name: /^Registrar/ })).toBeNull()
    cleanup()
    await renderProduction(<RecordsScreen />, {
      productionGateway: gateway(),
      permissions: ['production.read'],
    })
    await screen.findByRole('region', { name: 'Refugo' })
    expect(screen.queryByRole('button', { name: /^Registrar/ })).toBeNull()
  })

  it('sem resources.employees.read: sem formulário de mão de obra e sem consulta de colaboradores', async () => {
    const employeeGateway = createFakeEmployeeGateway()
    await renderProduction(<RecordsScreen />, {
      productionGateway: gateway({
        listRecords: (_i: string, kind: string) => okResult(kind === 'labor' ? [labor()] : []),
      }),
      permissions: MANAGE,
      employeeGateway,
    })
    const labourSection = await region('Mão de obra')
    expect(await labourSection.findByText('Colaborador oculto')).toBeTruthy()
    expect(labourSection.getByText('Sem permissão para ver colaboradores.')).toBeTruthy()
    expect(labourSection.queryByRole('button', { name: 'Registrar mão de obra' })).toBeNull()
    expect(employeeGateway.calls.list).toHaveLength(0)
  })
})

describe('RecordsScreen — consumo', () => {
  async function open(productionGateway = gateway()) {
    const rendered = await renderProduction(<RecordsScreen />, {
      productionGateway,
      permissions: ALL,
      ...resourceGateways(),
    })
    await rendered.user.click(await screen.findByRole('button', { name: 'Registrar consumo' }))
    const dialog = await screen.findByRole('dialog', { name: 'Registrar consumo' })
    return { ...rendered, productionGateway, dialog: within(dialog) }
  }

  async function fill(
    user: Awaited<ReturnType<typeof open>>['user'],
    dialog: Awaited<ReturnType<typeof open>>['dialog'],
    quantity = '2,5',
  ) {
    await user.selectOptions(await dialog.findByLabelText('Material'), 'Tecido algodão')
    await waitFor(() =>
      expect((dialog.getByLabelText('Unidade') as HTMLSelectElement).disabled).toBe(false),
    )
    await user.selectOptions(dialog.getByLabelText('Unidade'), 'cm')
    await user.type(dialog.getByLabelText('Quantidade'), quantity)
  }

  it('envia o pedido normalizado com a chave da intenção e recarrega', async () => {
    const { user, dialog, productionGateway } = await open()
    await fill(user, dialog)
    await user.click(dialog.getByRole('button', { name: 'Registrar' }))
    await waitFor(() => expect(productionGateway.calls.createRecord).toHaveLength(1))
    const [id, kind, key, request] = productionGateway.calls.createRecord[0]
    expect([id, kind, key]).toEqual([ORDER_ID, 'consumption', 'chave-1'])
    expect(request).toEqual({
      materialId: '11111111-1111-4111-8111-111111111111',
      quantity: '2.5',
      unitCode: 'cm',
      isRework: false,
    })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(productionGateway.calls.listRecords.length).toBeGreaterThan(5)
  })

  it('valida a quantidade sem enviar', async () => {
    const { user, dialog, productionGateway } = await open()
    await fill(user, dialog, '0')
    await user.click(dialog.getByRole('button', { name: 'Registrar' }))
    expect(dialog.getByText('A quantidade deve ser maior que zero.')).toBeTruthy()
    expect(productionGateway.calls.createRecord).toHaveLength(0)
  })

  it('reason_required destaca o motivo; ao informar, nova chave', async () => {
    const productionGateway = gateway({
      createRecord: failResult('conflict', 'reason_required'),
    })
    const { user, dialog } = await open(productionGateway)
    await fill(user, dialog)
    await user.click(dialog.getByRole('button', { name: 'Registrar' }))
    const alert = await dialog.findByRole('alert')
    expect(alert.textContent).toMatch(/Informe o motivo do consumo acima do planejado\./)
    expect(dialog.getByLabelText('Motivo').getAttribute('aria-invalid')).toBe('true')
    await user.type(dialog.getByLabelText('Motivo'), 'Sobra de corte')
    await user.click(dialog.getByRole('button', { name: 'Registrar' }))
    await waitFor(() => expect(productionGateway.calls.createRecord).toHaveLength(2))
    expect(productionGateway.calls.createRecord[0][2]).not.toBe(
      productionGateway.calls.createRecord[1][2],
    )
    expect(productionGateway.calls.createRecord[1][3]).toMatchObject({ reason: 'Sobra de corte' })
  })

  it('insufficient_availability mostra a mensagem em português', async () => {
    const { user, dialog } = await open(
      gateway({ createRecord: failResult('conflict', 'insufficient_availability') }),
    )
    await fill(user, dialog)
    await user.click(dialog.getByRole('button', { name: 'Registrar' }))
    expect((await dialog.findByRole('alert')).textContent).toMatch(/Material insuficiente/)
  })

  it('falha de rede: "Tentar de novo" reutiliza a mesma chave', async () => {
    const productionGateway = gateway({ createRecord: failResult('unavailable') })
    const { user, dialog } = await open(productionGateway)
    await fill(user, dialog)
    await user.click(dialog.getByRole('button', { name: 'Registrar' }))
    expect((await dialog.findByRole('alert')).textContent).toMatch(/Não foi possível confirmar/)
    productionGateway.respond('createRecord', okResult(consumption()))
    await user.click(dialog.getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(productionGateway.calls.createRecord).toHaveLength(2))
    expect(productionGateway.calls.createRecord[0][2]).toBe(
      productionGateway.calls.createRecord[1][2],
    )
  })

  it('duplo clique envia uma só vez', async () => {
    const { user, dialog, productionGateway } = await open()
    await fill(user, dialog)
    await user.dblClick(dialog.getByRole('button', { name: 'Registrar' }))
    await waitFor(() => expect(productionGateway.calls.createRecord).toHaveLength(1))
  })
})

describe('RecordsScreen — mão de obra e máquina', () => {
  it('só operações iniciadas; envia colaborador, horas e data', async () => {
    const productionGateway = gateway()
    const { user } = await renderProduction(<RecordsScreen />, {
      productionGateway,
      permissions: ALL,
      ...resourceGateways(),
    })
    await user.click(await screen.findByRole('button', { name: 'Registrar mão de obra' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Registrar mão de obra' }))
    const operation = dialog.getByLabelText('Operação') as HTMLSelectElement
    expect([...operation.options].map((option) => option.text)).toEqual([
      'Escolha a operação',
      '1. Corte',
    ])
    await user.selectOptions(operation, '1. Corte')
    await user.selectOptions(await dialog.findByLabelText('Colaborador'), 'Maria Souza')
    await user.type(dialog.getByLabelText('Horas'), '1,5')
    await user.click(dialog.getByRole('button', { name: 'Registrar' }))
    await waitFor(() => expect(productionGateway.calls.createRecord).toHaveLength(1))
    const [, kind, , request] = productionGateway.calls.createRecord[0]
    expect(kind).toBe('labor')
    expect(request).toMatchObject({
      operationId: OPERATION_ID,
      employeeId: EMPLOYEE_ID,
      hours: '1.5',
      isRework: false,
    })
    expect((request as { workDate: string }).workDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('máquinas só do centro da operação; machine_not_in_work_center e operation_not_started', async () => {
    const productionGateway = gateway({
      createRecord: failResult('conflict', 'operation_not_started'),
    })
    const { user } = await renderProduction(<RecordsScreen />, {
      productionGateway,
      permissions: ALL,
      ...resourceGateways(),
    })
    await user.click(await screen.findByRole('button', { name: 'Registrar máquina' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Registrar máquina' }))
    await user.selectOptions(dialog.getByLabelText('Operação'), '1. Corte')
    const machineSelect = dialog.getByLabelText('Máquina') as HTMLSelectElement
    await waitFor(() =>
      expect([...machineSelect.options].map((option) => option.text)).toEqual([
        'Escolha a máquina',
        'M1 — Máquina A',
      ]),
    )
    await user.selectOptions(machineSelect, 'M1 — Máquina A')
    await user.type(dialog.getByLabelText('Horas'), '2')
    await user.click(dialog.getByRole('button', { name: 'Registrar' }))
    expect((await dialog.findByRole('alert')).textContent).toMatch(/Inicie a operação/)
  })

  it('data futura é recusada antes do envio', async () => {
    const productionGateway = gateway()
    const { user } = await renderProduction(<RecordsScreen />, {
      productionGateway,
      permissions: ALL,
      ...resourceGateways(),
    })
    await user.click(await screen.findByRole('button', { name: 'Registrar mão de obra' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Registrar mão de obra' }))
    await user.selectOptions(dialog.getByLabelText('Operação'), '1. Corte')
    await user.selectOptions(await dialog.findByLabelText('Colaborador'), 'Maria Souza')
    await user.type(dialog.getByLabelText('Horas'), '1')
    const date = dialog.getByLabelText('Data de trabalho') as HTMLInputElement
    await user.clear(date)
    await user.type(date, '2099-01-01')
    await user.click(dialog.getByRole('button', { name: 'Registrar' }))
    expect(dialog.getByText('A data de trabalho não pode ser futura.')).toBeTruthy()
    expect(productionGateway.calls.createRecord).toHaveLength(0)
  })
})

describe('RecordsScreen — refugo e estorno', () => {
  it('registra refugo sem operação (omitida)', async () => {
    const productionGateway = gateway()
    const { user } = await renderProduction(<RecordsScreen />, {
      productionGateway,
      permissions: ALL,
      ...resourceGateways(),
    })
    await user.click(await screen.findByRole('button', { name: 'Registrar refugo' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Registrar refugo' }))
    await user.type(dialog.getByLabelText('Peças'), '3')
    await user.type(dialog.getByLabelText('Motivo'), 'Defeito de costura')
    await user.click(dialog.getByRole('button', { name: 'Registrar' }))
    await waitFor(() => expect(productionGateway.calls.createRecord).toHaveLength(1))
    expect(productionGateway.calls.createRecord[0].slice(1, 2)).toEqual(['scrap'])
    expect(productionGateway.calls.createRecord[0][3]).toEqual({
      quantity: 3,
      reason: 'Defeito de costura',
    })
  })

  it('estorna com confirmação, motivo e chave; already_reversed mostra a mensagem', async () => {
    const productionGateway = gateway({
      listRecords: (_i: string, kind: string) => okResult(kind === 'loss' ? [loss()] : []),
    })
    const { user } = await renderProduction(<RecordsScreen />, {
      productionGateway,
      permissions: ALL,
      ...resourceGateways(),
    })
    const section = await region('Perda de material')
    await user.click(await section.findByRole('button', { name: /Estornar/ }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Estornar registro' }))
    await user.click(dialog.getByRole('button', { name: 'Confirmar estorno' }))
    expect(dialog.getByText('Informe o motivo.')).toBeTruthy()
    productionGateway.respond('reverseRecord', failResult('conflict', 'already_reversed'))
    await user.type(dialog.getByLabelText('Motivo'), 'Lançado errado')
    await user.click(dialog.getByRole('button', { name: 'Confirmar estorno' }))
    expect((await dialog.findByRole('alert')).textContent).toMatch(/já foi estornado/)
    expect(productionGateway.calls.reverseRecord[0].slice(0, 2)).toEqual([ORDER_ID, 'loss'])
    expect(productionGateway.calls.reverseRecord[0][4]).toBe('Lançado errado')
    expect(productionGateway.calls.reverseRecord[0][3]).toBe('chave-1')
  })
})
