import type { UnknownAction } from '@reduxjs/toolkit'
import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  createMachine,
  loadMachine,
  loadMachinePage,
  setMachineStatus,
  updateMachine,
} from '../application/machineThunks'
import {
  machine,
  machines,
  MACHINE_ID,
  WORK_CENTER_ID,
} from '../application/testing/fakeResourceGateways'
import {
  initialMachinesState,
  machineListApplied,
  machineNoticeShown,
  machineSaved,
  machinesSlice,
  type MachinesState,
} from './machinesSlice'

const reducer = machinesSlice.reducer
const reduce = (actions: UnknownAction[], state: MachinesState = initialMachinesState) =>
  actions.reduce(reducer, state)

const pageArg = { page: 1, status: null, workCenterId: null } as const
const open = (item = machine()) =>
  reduce([
    loadMachine.pending('r1', { id: item.id }),
    loadMachine.fulfilled(item, 'r1', { id: item.id }),
  ])

describe('estado inicial', () => {
  it('começa vazio', () => {
    const state = reducer(undefined, { type: '@@init' })
    expect(state).toEqual(initialMachinesState)
    expect(state.listRequired).toBe(false)
    expect(state.list.load).toBe('idle')
  })
})

describe('lista', () => {
  it('guarda página, filtro e itens, e marca próxima página só se veio completa', () => {
    const full = machines(25)
    const state = reduce([
      loadMachinePage.pending('p1', { page: 2, status: 'active', workCenterId: WORK_CENTER_ID }),
      loadMachinePage.fulfilled(full, 'p1', {
        page: 2,
        status: 'active',
        workCenterId: WORK_CENTER_ID,
      }),
    ])
    expect(state.list).toMatchObject({
      page: 2,
      status: 'active',
      workCenterId: WORK_CENTER_ID,
      load: 'ready',
      hasNext: true,
    })
    expect(state.list.items).toHaveLength(25)
    const partial = reduce([
      loadMachinePage.pending('p1', pageArg),
      loadMachinePage.fulfilled(machines(3), 'p1', pageArg),
    ])
    expect(partial.list.hasNext).toBe(false)
  })

  it('ignora resultado de pedido obsoleto', () => {
    const state = reduce([
      loadMachinePage.pending('p1', pageArg),
      loadMachinePage.pending('p2', { page: 2, status: 'inactive', workCenterId: null }),
      loadMachinePage.fulfilled(machines(2), 'p1', pageArg),
    ])
    expect(state.list).toMatchObject({ page: 2, status: 'inactive', load: 'loading', items: [] })
  })

  it('falha guarda o erro; descartada não altera', () => {
    const failed = reduce([
      loadMachinePage.pending('p1', pageArg),
      loadMachinePage.rejected(null, 'p1', pageArg, { kind: 'network' }, { discarded: false }),
    ])
    expect(failed.list).toMatchObject({ load: 'failed', error: { kind: 'network' } })
    const discarded = reduce([
      loadMachinePage.pending('p1', pageArg),
      loadMachinePage.rejected(null, 'p1', pageArg, { kind: 'unexpected' }, { discarded: true }),
    ])
    expect(discarded.list.load).toBe('loading')
  })
})

describe('máquina aberto', () => {
  it('guarda o máquina e limpa ao trocar de id', () => {
    const state = open()
    expect(state.current).toMatchObject({ id: MACHINE_ID, load: 'ready', item: machine() })
    const other = { id: '77777777-7777-4777-8777-777777777777' }
    expect(reducer(state, loadMachine.pending('r2', other)).current.item).toBeNull()
    expect(
      reducer(state, loadMachine.pending('r2', { id: MACHINE_ID })).current.item,
    ).not.toBeNull()
  })

  it('not_found limpa o item e guarda o erro', () => {
    const state = reduce(
      [
        loadMachine.pending('r2', { id: MACHINE_ID }),
        loadMachine.rejected(
          null,
          'r2',
          { id: MACHINE_ID },
          { kind: 'not_found' },
          { discarded: false },
        ),
      ],
      open(),
    )
    expect(state.current).toMatchObject({
      load: 'failed',
      item: null,
      error: { kind: 'not_found' },
    })
  })

  it('ignora pedido obsoleto', () => {
    const state = reduce([
      loadMachine.pending('r1', { id: MACHINE_ID }),
      loadMachine.pending('r2', { id: MACHINE_ID }),
      loadMachine.fulfilled(machine({ name: 'Antigo' }), 'r1', { id: MACHINE_ID }),
    ])
    expect(state.current.item).toBeNull()
  })
})

describe('escritas', () => {
  const listed = reduce([
    loadMachinePage.pending('p1', pageArg),
    loadMachinePage.fulfilled([machine(), ...machines(2)], 'p1', pageArg),
    loadMachine.pending('r1', { id: MACHINE_ID }),
    loadMachine.fulfilled(machine(), 'r1', { id: MACHINE_ID }),
  ])

  it.each([
    [
      'update',
      (item: ReturnType<typeof machine>) =>
        updateMachine.fulfilled(item, 'w', { id: item.id, input: item }),
    ],
    [
      'status',
      (item: ReturnType<typeof machine>) =>
        setMachineStatus.fulfilled(item, 'w', { id: item.id, status: item.status }),
    ],
  ])('%s atualiza o máquina aberto e a linha da lista', (_, action) => {
    const saved = machine({ name: 'Costura 2', status: 'inactive' })
    const state = reducer(listed, action(saved))
    expect(state.current.item).toEqual(saved)
    expect(state.list.items[0]).toEqual(saved)
  })

  it('machineSaved também atualiza pelo id e ignora ids desconhecidos', () => {
    const saved = machine({ name: 'Outro nome' })
    expect(reducer(listed, machineSaved(saved)).list.items[0].name).toBe('Outro nome')
    const unknown = machine({ id: '77777777-7777-4777-8777-777777777777' })
    const state = reducer(listed, machineSaved(unknown))
    expect(state.list.items).toEqual(listed.list.items)
    expect(state.current.item).toEqual(listed.current.item)
  })

  it('criar não altera a lista; guarda um aviso para a página do máquina, lido uma vez', () => {
    const created = machine({ id: '88888888-8888-4888-8888-888888888888' })
    const state = reducer(
      listed,
      createMachine.fulfilled(created, 'w', { name: 'a', code: 'b', workCenterId: WORK_CENTER_ID }),
    )
    expect(state.list.items).toEqual(listed.list.items)
    expect(state.notice).toEqual({ machineId: created.id, kind: 'created' })
    expect(reducer(state, machineNoticeShown()).notice).toBeNull()
  })
})

describe('contexto', () => {
  const loaded = open()

  it('troca de loja limpa e liga listRequired; a lista o desliga', () => {
    const state = reducer(loaded, tenantContextReset({ reason: 'switch' }))
    expect(state.current.item).toBeNull()
    expect(state.list.items).toEqual([])
    expect(state.listRequired).toBe(true)
    expect(reducer(state, machineListApplied()).listRequired).toBe(false)
  })

  it('perda de loja limpa sem ligar o indicador', () => {
    const state = reducer(loaded, tenantContextReset({ reason: 'lost' }))
    expect(state.current.item).toBeNull()
    expect(state.listRequired).toBe(false)
  })

  it('fim da sessão limpa tudo', () => {
    expect(reducer(loaded, sessionEnded({ reason: 'logout' }))).toEqual(initialMachinesState)
  })
})
