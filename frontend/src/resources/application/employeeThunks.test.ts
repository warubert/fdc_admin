import { describe, expect, it } from 'vitest'
import {
  deferred,
  ok,
  twoTenantIdentity,
} from '../../identity/application/testing/fakeIdentityGateway'
import { handleForbidden, selectTenant } from '../../identity/application/thunks'
import {
  createEmployee,
  loadEmployee,
  loadEmployeePage,
  setEmployeeStatus,
  updateEmployee,
} from './employeeThunks'
import {
  createFakeEmployeeGateway,
  EMPLOYEE_ID,
  employees,
  failResult,
  JOB_FUNCTION_ID,
  okResult,
  paginate,
} from './testing/fakeResourceGateways'
import type { Result } from './ports'
import { setupResourcesStore } from './testing/resourcesStore'

const setup = (gw = createFakeEmployeeGateway()) => setupResourcesStore({ employeeGateway: gw })
const input = { name: 'Maria Souza', jobFunctionId: JOB_FUNCTION_ID, registrationCode: 'M-001' }

describe('consultas e escritas', () => {
  it('loadEmployeePage envia página, deslocamento, filtro e o sinal do escopo', async () => {
    const all = employees(30)
    const gw = createFakeEmployeeGateway({ list: paginate(all) })
    const { store, requestScope } = await setup(gw)
    const result = await store.dispatch(loadEmployeePage({ page: 2, status: 'inactive' }))
    expect(result.payload).toEqual(all.slice(25))
    expect(gw.calls.list[0]).toEqual([
      { limit: 25, offset: 25, status: 'inactive' },
      requestScope.signal(),
    ])
  })

  it('loadEmployee consulta o colaborador pelo id com o sinal do escopo', async () => {
    const gw = createFakeEmployeeGateway()
    const { store, requestScope } = await setup(gw)
    const result = await store.dispatch(loadEmployee({ id: EMPLOYEE_ID }))
    expect(loadEmployee.fulfilled.match(result)).toBe(true)
    expect(gw.calls.get).toEqual([[EMPLOYEE_ID, requestScope.signal()]])
    gw.respond('get', failResult('not_found'))
    expect((await store.dispatch(loadEmployee({ id: EMPLOYEE_ID }))).payload).toEqual({
      kind: 'not_found',
    })
  })

  it('escritas enviam os dados uma vez', async () => {
    const gw = createFakeEmployeeGateway()
    const { store } = await setup(gw)
    expect(createEmployee.fulfilled.match(await store.dispatch(createEmployee(input)))).toBe(true)
    await store.dispatch(updateEmployee({ id: EMPLOYEE_ID, input }))
    await store.dispatch(setEmployeeStatus({ id: EMPLOYEE_ID, status: 'inactive' }))
    expect(gw.calls.create).toEqual([[input]])
    expect(gw.calls.update).toEqual([[EMPLOYEE_ID, input]])
    expect(gw.calls.setStatus).toEqual([[EMPLOYEE_ID, 'inactive']])
  })

  it('propaga o conflito refinado de matrícula', async () => {
    const { store } = await setup(
      createFakeEmployeeGateway({ create: failResult('conflict', 'duplicate_registration_code') }),
    )
    const result = await store.dispatch(createEmployee(input))
    expect(result.payload).toEqual({ kind: 'conflict', reason: 'duplicate_registration_code' })
  })
})

type Store = Awaited<ReturnType<typeof setup>>['store']
type Run = (store: Store) => Promise<{ type: string; payload?: unknown; meta: unknown }>

const RUNS: Record<string, [string, Run]> = {
  loadEmployee: ['get', (s) => s.dispatch(loadEmployee({ id: EMPLOYEE_ID }))],
  loadEmployeePage: ['list', (s) => s.dispatch(loadEmployeePage({ page: 1, status: null }))],
  createEmployee: ['create', (s) => s.dispatch(createEmployee(input))],
  updateEmployee: ['update', (s) => s.dispatch(updateEmployee({ id: EMPLOYEE_ID, input }))],
  setEmployeeStatus: [
    'setStatus',
    (s) => s.dispatch(setEmployeeStatus({ id: EMPLOYEE_ID, status: 'active' })),
  ],
}

describe('escritas não repetem depois de falha de rede', () => {
  it.each(['createEmployee', 'updateEmployee', 'setEmployeeStatus'])('%s', async (name) => {
    const [method, run] = RUNS[name]
    const gw = createFakeEmployeeGateway({ [method]: failResult('network') })
    const { store } = await setup(gw)
    const result = await run(store)
    expect(result.payload).toEqual({ kind: 'network' })
    expect(gw.calls[method as 'create']).toHaveLength(1)
  })
})

describe('descarte na troca de loja', () => {
  it.each(Object.keys(RUNS))('%s descarta o resultado', async (name) => {
    const [method, run] = RUNS[name]
    const pending = deferred<Result<unknown>>()
    const gw = createFakeEmployeeGateway()
    gw.respond(method as never, (() => pending.promise) as never)
    const context = await setup(gw)
    context.gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
    context.gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    await context.store.dispatch(handleForbidden())
    const running = run(context.store)
    await context.store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(okResult([]) as Result<unknown>)
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })
})

describe('403', () => {
  it.each(Object.keys(RUNS))('%s recarrega as permissões antes de rejeitar', async (name) => {
    const [method, run] = RUNS[name]
    const gw = createFakeEmployeeGateway({ [method]: failResult('forbidden') })
    const { store, gateway } = await setup(gw)
    const before = gateway.calls.getIdentity.length
    const result = await run(store)
    expect(result.payload).toEqual({ kind: 'forbidden' })
    expect(gateway.calls.getIdentity.length).toBe(before + 1)
  })
})
