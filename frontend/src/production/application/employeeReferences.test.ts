import { describe, expect, it } from 'vitest'
import {
  createFakeEmployeeGateway,
  employee,
  employees,
  okResult,
} from '../../resources/application/testing/fakeResourceGateways'
import { loadEmployeeReferences } from './employeeReferences'
import { setupProductionStore } from './testing/productionStore'

describe('loadEmployeeReferences', () => {
  it('lê as páginas de 100 até a incompleta e devolve o índice sem gravar no store', async () => {
    const employeeGateway = createFakeEmployeeGateway({
      list: (...args: unknown[]) => {
        const page = args[0] as { offset: number; limit: number }
        return Promise.resolve(
          okResult(page.offset === 0 ? employees(100) : [employee({ name: 'Última' })]),
        )
      },
    })
    const { store } = await setupProductionStore({
      productionGateway: undefined,
      employeeGateway,
    })
    const before = JSON.stringify(store.getState())
    const result = await store.dispatch(loadEmployeeReferences())
    expect(result.meta.requestStatus).toBe('fulfilled')
    expect(result.payload).toMatchObject({ truncated: false })
    expect((result.payload as { items: unknown[] }).items).toHaveLength(101)
    expect(employeeGateway.calls.list).toHaveLength(2)
    expect(employeeGateway.calls.list[0][0]).toEqual({ limit: 100, offset: 0, status: null })
    expect(JSON.stringify(store.getState())).toBe(before)
  })

  it('devolve o erro quando a consulta falha', async () => {
    const employeeGateway = createFakeEmployeeGateway({
      list: { ok: false, error: { kind: 'unavailable' } },
    })
    const { store } = await setupProductionStore({ employeeGateway })
    const result = await store.dispatch(loadEmployeeReferences())
    expect(result.meta.requestStatus).toBe('rejected')
    expect(result.payload).toMatchObject({ kind: 'unavailable' })
  })
})
