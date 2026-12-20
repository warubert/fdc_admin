import type { UnknownAction } from '@reduxjs/toolkit'
import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  createWorkCenter,
  loadWorkCenter,
  loadWorkCenterIndex,
  loadWorkCenterPage,
  setWorkCenterStatus,
  updateWorkCenter,
} from '../application/workCenterThunks'
import {
  workCenter,
  workCenters,
  WORK_CENTER_ID,
} from '../application/testing/fakeResourceGateways'
import {
  initialWorkCentersState,
  workCenterListApplied,
  workCenterNoticeShown,
  workCenterSaved,
  workCentersSlice,
  type WorkCentersState,
} from './workCentersSlice'

const reducer = workCentersSlice.reducer
const reduce = (actions: UnknownAction[], state: WorkCentersState = initialWorkCentersState) =>
  actions.reduce(reducer, state)

const pageArg = { page: 1, status: null } as const
const open = (item = workCenter()) =>
  reduce([
    loadWorkCenter.pending('r1', { id: item.id }),
    loadWorkCenter.fulfilled(item, 'r1', { id: item.id }),
  ])

describe('estado inicial', () => {
  it('começa vazio', () => {
    const state = reducer(undefined, { type: '@@init' })
    expect(state).toEqual(initialWorkCentersState)
    expect(state.listRequired).toBe(false)
    expect(state.list.load).toBe('idle')
  })
})

describe('lista', () => {
  it('guarda página, filtro e itens, e marca próxima página só se veio completa', () => {
    const full = workCenters(25)
    const state = reduce([
      loadWorkCenterPage.pending('p1', { page: 2, status: 'active' }),
      loadWorkCenterPage.fulfilled(full, 'p1', { page: 2, status: 'active' }),
    ])
    expect(state.list).toMatchObject({ page: 2, status: 'active', load: 'ready', hasNext: true })
    expect(state.list.items).toHaveLength(25)
    const partial = reduce([
      loadWorkCenterPage.pending('p1', pageArg),
      loadWorkCenterPage.fulfilled(workCenters(3), 'p1', pageArg),
    ])
    expect(partial.list.hasNext).toBe(false)
  })

  it('ignora resultado de pedido obsoleto', () => {
    const state = reduce([
      loadWorkCenterPage.pending('p1', pageArg),
      loadWorkCenterPage.pending('p2', { page: 2, status: 'inactive' }),
      loadWorkCenterPage.fulfilled(workCenters(2), 'p1', pageArg),
    ])
    expect(state.list).toMatchObject({ page: 2, status: 'inactive', load: 'loading', items: [] })
  })

  it('falha guarda o erro; descartada não altera', () => {
    const failed = reduce([
      loadWorkCenterPage.pending('p1', pageArg),
      loadWorkCenterPage.rejected(null, 'p1', pageArg, { kind: 'network' }, { discarded: false }),
    ])
    expect(failed.list).toMatchObject({ load: 'failed', error: { kind: 'network' } })
    const discarded = reduce([
      loadWorkCenterPage.pending('p1', pageArg),
      loadWorkCenterPage.rejected(null, 'p1', pageArg, { kind: 'unexpected' }, { discarded: true }),
    ])
    expect(discarded.list.load).toBe('loading')
  })
})

describe('centro aberto', () => {
  it('guarda o centro e limpa ao trocar de id', () => {
    const state = open()
    expect(state.current).toMatchObject({ id: WORK_CENTER_ID, load: 'ready', item: workCenter() })
    const other = { id: '22222222-2222-4222-8222-222222222222' }
    expect(reducer(state, loadWorkCenter.pending('r2', other)).current.item).toBeNull()
    expect(
      reducer(state, loadWorkCenter.pending('r2', { id: WORK_CENTER_ID })).current.item,
    ).not.toBeNull()
  })

  it('not_found limpa o item e guarda o erro', () => {
    const state = reduce(
      [
        loadWorkCenter.pending('r2', { id: WORK_CENTER_ID }),
        loadWorkCenter.rejected(
          null,
          'r2',
          { id: WORK_CENTER_ID },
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
      loadWorkCenter.pending('r1', { id: WORK_CENTER_ID }),
      loadWorkCenter.pending('r2', { id: WORK_CENTER_ID }),
      loadWorkCenter.fulfilled(workCenter({ name: 'Antigo' }), 'r1', { id: WORK_CENTER_ID }),
    ])
    expect(state.current.item).toBeNull()
  })
})

describe('índice', () => {
  const items = workCenters(3)
  const loaded = reduce([
    loadWorkCenterIndex.pending('i1', undefined),
    loadWorkCenterIndex.fulfilled({ items, truncated: true }, 'i1', undefined),
  ])

  it('guarda itens e o aviso de truncamento', () => {
    expect(loaded.index).toMatchObject({ load: 'ready', truncated: true, items })
  })

  it('ignora pedido obsoleto e falha descartada; guarda falha real', () => {
    const stale = reduce([
      loadWorkCenterIndex.pending('i1', undefined),
      loadWorkCenterIndex.pending('i2', undefined),
      loadWorkCenterIndex.fulfilled({ items, truncated: false }, 'i1', undefined),
    ])
    expect(stale.index).toMatchObject({ load: 'loading', items: [] })
    const discarded = reduce([
      loadWorkCenterIndex.pending('i1', undefined),
      loadWorkCenterIndex.rejected(
        null,
        'i1',
        undefined,
        { kind: 'unexpected' },
        { discarded: true },
      ),
    ])
    expect(discarded.index.load).toBe('loading')
    const failed = reduce([
      loadWorkCenterIndex.pending('i1', undefined),
      loadWorkCenterIndex.rejected(
        null,
        'i1',
        undefined,
        { kind: 'network' },
        { discarded: false },
      ),
    ])
    expect(failed.index).toMatchObject({ load: 'failed', error: { kind: 'network' } })
  })

  it('escritas e workCenterSaved atualizam o item do índice', () => {
    const saved = { ...items[1], name: 'Novo nome', status: 'inactive' as const }
    expect(reducer(loaded, workCenterSaved(saved)).index.items[1]).toEqual(saved)
    expect(
      reducer(
        loaded,
        setWorkCenterStatus.fulfilled(saved, 'w', { id: saved.id, status: 'inactive' }),
      ).index.items[1],
    ).toEqual(saved)
  })

  it('troca de loja e fim da sessão limpam o índice', () => {
    expect(reducer(loaded, tenantContextReset({ reason: 'switch' })).index.items).toEqual([])
    expect(reducer(loaded, sessionEnded({ reason: 'logout' }))).toEqual(initialWorkCentersState)
  })
})

describe('escritas', () => {
  const listed = reduce([
    loadWorkCenterPage.pending('p1', pageArg),
    loadWorkCenterPage.fulfilled([workCenter(), ...workCenters(2)], 'p1', pageArg),
    loadWorkCenter.pending('r1', { id: WORK_CENTER_ID }),
    loadWorkCenter.fulfilled(workCenter(), 'r1', { id: WORK_CENTER_ID }),
  ])

  it.each([
    [
      'update',
      (item: ReturnType<typeof workCenter>) =>
        updateWorkCenter.fulfilled(item, 'w', { id: item.id, input: item }),
    ],
    [
      'status',
      (item: ReturnType<typeof workCenter>) =>
        setWorkCenterStatus.fulfilled(item, 'w', { id: item.id, status: item.status }),
    ],
  ])('%s atualiza o centro aberto e a linha da lista', (_, action) => {
    const saved = workCenter({ name: 'Costura 2', status: 'inactive' })
    const state = reducer(listed, action(saved))
    expect(state.current.item).toEqual(saved)
    expect(state.list.items[0]).toEqual(saved)
  })

  it('workCenterSaved também atualiza pelo id e ignora ids desconhecidos', () => {
    const saved = workCenter({ name: 'Outro nome' })
    expect(reducer(listed, workCenterSaved(saved)).list.items[0].name).toBe('Outro nome')
    const unknown = workCenter({ id: '77777777-7777-4777-8777-777777777777' })
    const state = reducer(listed, workCenterSaved(unknown))
    expect(state.list.items).toEqual(listed.list.items)
    expect(state.current.item).toEqual(listed.current.item)
  })

  it('criar não altera a lista; guarda um aviso para a página do centro, lido uma vez', () => {
    const created = workCenter({ id: '88888888-8888-4888-8888-888888888888' })
    const state = reducer(
      listed,
      createWorkCenter.fulfilled(created, 'w', { name: 'a', code: 'b', description: null }),
    )
    expect(state.list.items).toEqual(listed.list.items)
    expect(state.notice).toEqual({ workCenterId: created.id, kind: 'created' })
    expect(reducer(state, workCenterNoticeShown()).notice).toBeNull()
  })
})

describe('contexto', () => {
  const loaded = open()

  it('troca de loja limpa e liga listRequired; a lista o desliga', () => {
    const state = reducer(loaded, tenantContextReset({ reason: 'switch' }))
    expect(state.current.item).toBeNull()
    expect(state.list.items).toEqual([])
    expect(state.listRequired).toBe(true)
    expect(reducer(state, workCenterListApplied()).listRequired).toBe(false)
  })

  it('perda de loja limpa sem ligar o indicador', () => {
    const state = reducer(loaded, tenantContextReset({ reason: 'lost' }))
    expect(state.current.item).toBeNull()
    expect(state.listRequired).toBe(false)
  })

  it('fim da sessão limpa tudo', () => {
    expect(reducer(loaded, sessionEnded({ reason: 'logout' }))).toEqual(initialWorkCentersState)
  })
})
