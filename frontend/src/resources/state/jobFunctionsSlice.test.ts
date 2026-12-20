import type { UnknownAction } from '@reduxjs/toolkit'
import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  createJobFunction,
  loadJobFunctionIndex,
  loadJobFunctionPage,
  setJobFunctionStatus,
  updateJobFunction,
} from '../application/jobFunctionThunks'
import { jobFunction, jobFunctions } from '../application/testing/fakeResourceGateways'
import {
  initialJobFunctionsState,
  jobFunctionsSlice,
  type JobFunctionsState,
} from './jobFunctionsSlice'

const reducer = jobFunctionsSlice.reducer
const reduce = (actions: UnknownAction[], state: JobFunctionsState = initialJobFunctionsState) =>
  actions.reduce(reducer, state)
const pageArg = { page: 1, status: null } as const

describe('lista', () => {
  it('guarda página, filtro e itens; hasNext só com página completa', () => {
    const full = reduce([
      loadJobFunctionPage.pending('p1', { page: 2, status: 'active' }),
      loadJobFunctionPage.fulfilled(jobFunctions(25), 'p1', { page: 2, status: 'active' }),
    ])
    expect(full.list).toMatchObject({ page: 2, status: 'active', load: 'ready', hasNext: true })
    const partial = reduce([
      loadJobFunctionPage.pending('p1', pageArg),
      loadJobFunctionPage.fulfilled(jobFunctions(3), 'p1', pageArg),
    ])
    expect(partial.list.hasNext).toBe(false)
  })

  it('ignora pedido obsoleto; falha guarda erro; descartada não altera', () => {
    const stale = reduce([
      loadJobFunctionPage.pending('p1', pageArg),
      loadJobFunctionPage.pending('p2', { page: 2, status: 'inactive' }),
      loadJobFunctionPage.fulfilled(jobFunctions(2), 'p1', pageArg),
    ])
    expect(stale.list).toMatchObject({ load: 'loading', items: [] })
    const failed = reduce([
      loadJobFunctionPage.pending('p1', pageArg),
      loadJobFunctionPage.rejected(null, 'p1', pageArg, { kind: 'network' }, { discarded: false }),
    ])
    expect(failed.list).toMatchObject({ load: 'failed', error: { kind: 'network' } })
    const discarded = reduce([
      loadJobFunctionPage.pending('p1', pageArg),
      loadJobFunctionPage.rejected(
        null,
        'p1',
        pageArg,
        { kind: 'unexpected' },
        { discarded: true },
      ),
    ])
    expect(discarded.list.load).toBe('loading')
  })
})

describe('índice', () => {
  const items = jobFunctions(3)
  const loaded = reduce([
    loadJobFunctionIndex.pending('i1', undefined),
    loadJobFunctionIndex.fulfilled({ items, truncated: true }, 'i1', undefined),
  ])

  it('guarda itens e truncamento; ignora obsoleto', () => {
    expect(loaded.index).toMatchObject({ load: 'ready', truncated: true, items })
    const stale = reduce([
      loadJobFunctionIndex.pending('i1', undefined),
      loadJobFunctionIndex.pending('i2', undefined),
      loadJobFunctionIndex.fulfilled({ items, truncated: false }, 'i1', undefined),
    ])
    expect(stale.index).toMatchObject({ load: 'loading', items: [] })
  })

  it('falha real guarda erro; descartada não altera', () => {
    const failed = reduce([
      loadJobFunctionIndex.pending('i1', undefined),
      loadJobFunctionIndex.rejected(
        null,
        'i1',
        undefined,
        { kind: 'unavailable' },
        { discarded: false },
      ),
    ])
    expect(failed.index).toMatchObject({ load: 'failed', error: { kind: 'unavailable' } })
    const discarded = reduce([
      loadJobFunctionIndex.pending('i1', undefined),
      loadJobFunctionIndex.rejected(
        null,
        'i1',
        undefined,
        { kind: 'unexpected' },
        { discarded: true },
      ),
    ])
    expect(discarded.index.load).toBe('loading')
  })

  it('renomear e mudar o estado atualizam lista e índice', () => {
    const state = reduce(
      [
        loadJobFunctionPage.pending('p1', pageArg),
        loadJobFunctionPage.fulfilled(items, 'p1', pageArg),
      ],
      loaded,
    )
    const saved = jobFunction({ ...items[1], name: 'Novo nome' })
    const renamed = reducer(
      state,
      updateJobFunction.fulfilled(saved, 'w', { id: saved.id, input: { name: 'Novo nome' } }),
    )
    expect(renamed.list.items[1]).toEqual(saved)
    expect(renamed.index.items[1]).toEqual(saved)
    const inactive = { ...saved, status: 'inactive' as const }
    const changed = reducer(
      renamed,
      setJobFunctionStatus.fulfilled(inactive, 'w', { id: saved.id, status: 'inactive' }),
    )
    expect(changed.index.items[1].status).toBe('inactive')
    expect(changed.list.items[1].status).toBe('inactive')
  })

  it('criar acrescenta ao índice carregado, ordem do servidor desconhecida', () => {
    const created = jobFunction({ id: 'novo', name: 'Nova' })
    const state = reducer(loaded, createJobFunction.fulfilled(created, 'w', { name: 'Nova' }))
    expect(state.index.items).toContainEqual(created)
  })
})

describe('contexto', () => {
  const loaded = reduce([
    loadJobFunctionPage.pending('p1', pageArg),
    loadJobFunctionPage.fulfilled(jobFunctions(2), 'p1', pageArg),
    loadJobFunctionIndex.pending('i1', undefined),
    loadJobFunctionIndex.fulfilled({ items: jobFunctions(2), truncated: false }, 'i1', undefined),
  ])

  it('troca de loja e fim da sessão limpam tudo', () => {
    expect(reducer(loaded, tenantContextReset({ reason: 'switch' }))).toEqual(
      initialJobFunctionsState,
    )
    expect(reducer(loaded, sessionEnded({ reason: 'logout' }))).toEqual(initialJobFunctionsState)
  })
})
