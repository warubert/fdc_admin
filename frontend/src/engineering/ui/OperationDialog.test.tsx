// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  machine,
  okResult as resourceOk,
  workCenter,
} from '../../resources/application/testing/fakeResourceGateways'
import type { Result } from '../application/ports'
import { loadMachineReferences, loadWorkCenterReferences } from '../application/referenceThunks'
import {
  CENTER_A,
  createFakeSpecificationGateway,
  failResult,
  MACHINE_A,
  operation,
  VERSION_ID,
  version,
} from '../application/testing/fakeSpecificationGateway'
import { OperationDialog } from './OperationDialog'
import { ALL, renderEngineering } from './testing/renderEngineering'

afterEach(cleanup)

const CENTER_B = '88888888-0000-4000-8000-000000000002'
const CENTER_OLD = '88888888-0000-4000-8000-000000000003'
const MACHINE_B = '99999999-0000-4000-8000-000000000002'

const draft = version({
  id: VERSION_ID,
  status: 'draft',
  revision: 4,
  notes: null,
  items: [],
  operations: [
    operation({ sequence: 10, name: 'Corte', workCenterId: CENTER_A, machineId: MACHINE_A }),
  ],
})

async function setup({
  index = null,
  gateway = createFakeSpecificationGateway(),
  value = draft,
}: {
  index?: number | null
  gateway?: ReturnType<typeof createFakeSpecificationGateway>
  value?: typeof draft
} = {}) {
  const onClose = vi.fn()
  const onSaved = vi.fn()
  const onReload = vi.fn()
  const rendered = await renderEngineering(
    <OperationDialog
      version={value}
      index={index}
      onClose={onClose}
      onSaved={onSaved}
      onReload={onReload}
    />,
    {
      permissions: ALL,
      specificationGateway: gateway,
      workCenterGateway: createFakeWorkCenterGateway({
        list: resourceOk([
          workCenter({ id: CENTER_A, code: 'COST', name: 'Costura' }),
          workCenter({ id: CENTER_B, code: 'ACAB', name: 'Acabamento' }),
          workCenter({ id: CENTER_OLD, code: 'ANT', name: 'Antigo', status: 'inactive' }),
        ]),
      }),
      machineGateway: createFakeMachineGateway({
        list: resourceOk([
          machine({ id: MACHINE_A, code: 'RT1', name: 'Reta 1', workCenterId: CENTER_A }),
          machine({ id: MACHINE_B, code: 'OV1', name: 'Overloque', workCenterId: CENTER_B }),
        ]),
      }),
      beforeRender: (store) => {
        void store.dispatch(loadWorkCenterReferences())
        void store.dispatch(loadMachineReferences())
      },
    },
  )
  await waitFor(() =>
    expect(
      screen.getByRole('combobox', { name: 'Centro de trabalho' }).querySelectorAll('option')
        .length,
    ).toBeGreaterThan(1),
  )
  return { ...rendered, gateway, onClose, onSaved, onReload }
}

const sequence$ = () => screen.getByRole('textbox', { name: 'Sequência' })
const name$ = () => screen.getByRole('textbox', { name: 'Nome da operação' })
const center$ = () => screen.getByRole('combobox', { name: 'Centro de trabalho' })
const machine$ = () => screen.getByRole('combobox', { name: 'Máquina' })
const setup$ = () => screen.getByRole('textbox', { name: 'Preparação por lote (min)' })
const run$ = () => screen.getByRole('textbox', { name: 'Tempo por unidade (min)' })
const save$ = () => screen.getByRole('button', { name: 'Salvar' })

async function fill(
  user: Awaited<ReturnType<typeof setup>>['user'],
  values: { seq?: string; name?: string; setup?: string; run?: string },
) {
  if (values.seq !== undefined) await user.type(sequence$(), values.seq)
  if (values.name !== undefined) await user.type(name$(), values.name)
  if (values.setup !== undefined) {
    await user.clear(setup$())
    await user.type(setup$(), values.setup)
  }
  if (values.run !== undefined) {
    await user.clear(run$())
    await user.type(run$(), values.run)
  }
}

const optionNames = (select: HTMLElement) =>
  within(select)
    .getAllByRole('option')
    .map((option) => option.textContent)

describe('OperationDialog — campos', () => {
  it('oferece centros ativos, e máquinas só depois de escolher o centro', async () => {
    const { user } = await setup()
    expect(screen.getByRole('dialog', { name: 'Adicionar operação' })).toBeTruthy()
    expect(optionNames(center$())).toEqual(['Escolha o centro', 'ACAB', 'COST'])
    expect(optionNames(machine$())).toEqual(['Sem máquina'])
    await user.selectOptions(center$(), CENTER_B)
    expect(optionNames(machine$())).toEqual(['Sem máquina', 'OV1'])
  })

  it('na edição mostra centro inativo atual, máquina atual e valores formatados', async () => {
    const inactive = version({
      ...draft,
      operations: [
        operation({
          sequence: 10,
          name: 'Corte',
          workCenterId: CENTER_OLD,
          machineId: null,
          setupMinutes: '5.000000',
          runMinutesPerUnit: '1.500000',
        }),
      ],
    })
    await setup({ index: 0, value: inactive })
    expect(screen.getByRole('dialog', { name: 'Editar operação' })).toBeTruthy()
    expect(optionNames(center$())).toContain('ANT (inativo)')
    expect((sequence$() as HTMLInputElement).value).toBe('10')
    expect((setup$() as HTMLInputElement).value).toBe('5')
    expect((run$() as HTMLInputElement).value).toBe('1,5')
  })

  it('trocar o centro limpa a máquina de outro centro', async () => {
    const { user } = await setup({ index: 0 })
    expect((machine$() as HTMLSelectElement).value).toBe(MACHINE_A)
    await user.selectOptions(center$(), CENTER_B)
    expect((machine$() as HTMLSelectElement).value).toBe('')
  })
})

describe('OperationDialog — validação e envio', () => {
  it('mostra erros por campo sem enviar', async () => {
    const { user, gateway } = await setup()
    await user.click(save$())
    expect(screen.getByText('Informe a sequência.')).toBeTruthy()
    expect(screen.getByText('Informe o nome da operação.')).toBeTruthy()
    expect(screen.getByText('Escolha o centro de trabalho.')).toBeTruthy()
    expect(sequence$().getAttribute('aria-invalid')).toBe('true')
    expect(gateway.calls.replaceContent).toHaveLength(0)
  })

  it('recusa sequência repetida e fora da faixa', async () => {
    const { user } = await setup()
    await fill(user, { seq: '10', name: 'Costura', setup: '0', run: '1' })
    await user.selectOptions(center$(), CENTER_A)
    await user.click(save$())
    expect(screen.getByText('Já existe uma operação com esta sequência.')).toBeTruthy()
    await user.clear(sequence$())
    await user.type(sequence$(), '10000')
    await user.click(save$())
    expect(screen.getByText('Use um número de 1 a 9.999.')).toBeTruthy()
  })

  it('recusa os dois tempos zerados', async () => {
    const { user } = await setup()
    await fill(user, { seq: '20', name: 'Costura', setup: '0', run: '0' })
    await user.selectOptions(center$(), CENTER_A)
    await user.click(save$())
    expect(screen.getByText('Informe ao menos um dos tempos maior que zero.')).toBeTruthy()
  })

  it('salva o conteúdo inteiro com a revisão e a máquina nula', async () => {
    const { user, gateway, onSaved } = await setup()
    await fill(user, { seq: '20', name: ' Costura ', setup: '2,5', run: '1' })
    await user.selectOptions(center$(), CENTER_B)
    await user.click(save$())
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    const [id, request] = gateway.calls.replaceContent[0]
    expect(id).toBe(VERSION_ID)
    expect(request.revision).toBe(4)
    expect(request.operations).toEqual([
      {
        sequence: 10,
        name: 'Corte',
        workCenterId: CENTER_A,
        machineId: MACHINE_A,
        setupMinutes: '5.000000',
        runMinutesPerUnit: '1.500000',
      },
      {
        sequence: 20,
        name: 'Costura',
        workCenterId: CENTER_B,
        machineId: null,
        setupMinutes: '2.5',
        runMinutesPerUnit: '1',
      },
    ])
  })

  it('na edição substitui a operação na mesma posição', async () => {
    const { user, gateway, onSaved } = await setup({ index: 0 })
    await user.clear(name$())
    await user.type(name$(), 'Corte fino')
    await user.click(save$())
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(gateway.calls.replaceContent[0][1].operations.map((entry) => entry.name)).toEqual([
      'Corte fino',
    ])
  })
})

describe('OperationDialog — recusas do servidor', () => {
  async function submitWith(failure: Result<never>) {
    const gateway = createFakeSpecificationGateway({ replaceContent: failure })
    const rendered = await setup({ index: 0, gateway })
    await rendered.user.click(save$())
    await screen.findByRole('alert')
    return rendered
  }

  it.each([
    ['duplicate_sequence', 'Já existe uma operação com esta sequência.'],
    ['machine_work_center_mismatch', 'A máquina não pertence ao centro de trabalho da operação.'],
  ] as const)('%s mantém o diálogo e os dados', async (reason, text) => {
    const { onClose } = await submitWith(failResult('conflict', reason))
    expect(screen.getByRole('alert').textContent).toBe(text)
    expect(name$()).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('inactive_reference mostra o texto próprio em português', async () => {
    await submitWith(failResult('validation', 'inactive_reference'))
    expect(screen.getByRole('alert').textContent).toBe(
      'A ficha usa um material, centro de trabalho ou máquina inativo. Troque a referência ou reative o cadastro e tente de novo.',
    )
  })

  it('stale_revision oferece "Recarregar versão"', async () => {
    const { user, onReload } = await submitWith(failResult('conflict', 'stale_revision'))
    await user.click(screen.getByRole('button', { name: 'Recarregar versão' }))
    expect(onReload).toHaveBeenCalled()
  })
})
