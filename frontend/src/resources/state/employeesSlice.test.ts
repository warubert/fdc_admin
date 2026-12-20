import type { UnknownAction } from '@reduxjs/toolkit'
import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadEmployeePage } from '../application/employeeThunks'
import { employees } from '../application/testing/fakeResourceGateways'
import { employeesSlice, initialEmployeesState, type EmployeesState } from './employeesSlice'

const reducer = employeesSlice.reducer
const reduce = (actions: UnknownAction[], state: EmployeesState = initialEmployeesState) =>
  actions.reduce(reducer, state)
const pageArg = { page: 1, status: null } as const

describe('lista de colaboradores', () => {
  it('guarda página, filtro e itens; hasNext só com página completa', () => {
    const full = reduce([
      loadEmployeePage.pending('p1', { page: 2, status: 'inactive' }),
      loadEmployeePage.fulfilled(employees(25), 'p1', { page: 2, status: 'inactive' }),
    ])
    expect(full.list).toMatchObject({ page: 2, status: 'inactive', load: 'ready', hasNext: true })
    const partial = reduce([
      loadEmployeePage.pending('p1', pageArg),
      loadEmployeePage.fulfilled(employees(3), 'p1', pageArg),
    ])
    expect(partial.list.hasNext).toBe(false)
  })

  it('ignora pedido obsoleto; falha guarda erro; descartada não altera', () => {
    const stale = reduce([
      loadEmployeePage.pending('p1', pageArg),
      loadEmployeePage.pending('p2', { page: 2, status: 'inactive' }),
      loadEmployeePage.fulfilled(employees(2), 'p1', pageArg),
    ])
    expect(stale.list).toMatchObject({ load: 'loading', items: [] })
    const failed = reduce([
      loadEmployeePage.pending('p1', pageArg),
      loadEmployeePage.rejected(null, 'p1', pageArg, { kind: 'forbidden' }, { discarded: false }),
    ])
    expect(failed.list).toMatchObject({ load: 'failed', error: { kind: 'forbidden' } })
    const discarded = reduce([
      loadEmployeePage.pending('p1', pageArg),
      loadEmployeePage.rejected(null, 'p1', pageArg, { kind: 'unexpected' }, { discarded: true }),
    ])
    expect(discarded.list.load).toBe('loading')
  })
})

describe('contexto', () => {
  const loaded = reduce([
    loadEmployeePage.pending('p1', pageArg),
    loadEmployeePage.fulfilled(employees(2), 'p1', pageArg),
  ])

  it('troca de loja e fim da sessão limpam os dados pessoais', () => {
    expect(reducer(loaded, tenantContextReset({ reason: 'switch' }))).toEqual(initialEmployeesState)
    expect(reducer(loaded, tenantContextReset({ reason: 'lost' }))).toEqual(initialEmployeesState)
    expect(reducer(loaded, sessionEnded({ reason: 'logout' }))).toEqual(initialEmployeesState)
  })
})
