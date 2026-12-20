// Apenas para testes: store mínimo (identidade + recursos) já autenticado na Loja Alfa, com
// gateways falsos, relógio fixo e chaves de idempotência determinísticas.
import {
  combineSlices,
  configureStore,
  type Middleware,
  type UnknownAction,
} from '@reduxjs/toolkit'
import { expect, vi } from 'vitest'
import {
  createCredentialStore,
  createRequestScope,
} from '../../../identity/application/credentials'
import {
  buildIdentity,
  createFakeIdentityGateway,
  membership,
  ok,
} from '../../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../../identity/application/thunks'
import { identitySlice } from '../../../identity/state/identitySlice'
import { sessionSlice } from '../../../identity/state/sessionSlice'
import { employeesSlice } from '../../state/employeesSlice'
import { jobFunctionsSlice } from '../../state/jobFunctionsSlice'
import { machinesSlice } from '../../state/machinesSlice'
import { resourceRatesSlice } from '../../state/resourceRatesSlice'
import { workCentersSlice } from '../../state/workCentersSlice'
import {
  createFakeEmployeeGateway,
  createFakeJobFunctionGateway,
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  NOW,
  type FakeEmployeeGateway,
  type FakeJobFunctionGateway,
  type FakeMachineGateway,
  type FakeWorkCenterGateway,
} from './fakeResourceGateways'

export const RESOURCES_PERMISSIONS = [
  'resources.read',
  'resources.manage',
  'resources.employees.read',
  'resources.employees.manage',
  'inventory.costs.read',
]

export async function setupResourcesStore(
  options: {
    workCenterGateway?: FakeWorkCenterGateway
    machineGateway?: FakeMachineGateway
    jobFunctionGateway?: FakeJobFunctionGateway
    employeeGateway?: FakeEmployeeGateway
    newIdempotencyKey?: () => string
    permissions?: string[]
  } = {},
) {
  const workCenterGateway = options.workCenterGateway ?? createFakeWorkCenterGateway()
  const machineGateway = options.machineGateway ?? createFakeMachineGateway()
  const jobFunctionGateway = options.jobFunctionGateway ?? createFakeJobFunctionGateway()
  const employeeGateway = options.employeeGateway ?? createFakeEmployeeGateway()
  let keyCount = 0
  const newIdempotencyKey = options.newIdempotencyKey ?? (() => `chave-${(keyCount += 1)}`)
  const gateway = createFakeIdentityGateway({
    getIdentity: ok(
      buildIdentity({
        activeTenantId: 'tenant-a',
        memberships: [membership({ permissions: options.permissions ?? RESOURCES_PERMISSIONS })],
      }),
    ),
  })
  const requestScope = createRequestScope()
  const extra = {
    gateway,
    credentials: createCredentialStore(),
    requestScope,
    clock: { now: () => NOW },
    workCenterGateway,
    machineGateway,
    jobFunctionGateway,
    employeeGateway,
    newIdempotencyKey,
  }
  const actions: UnknownAction[] = []
  const recorder: Middleware = () => (next) => (action) => {
    actions.push(action as UnknownAction)
    return next(action)
  }
  const store = configureStore({
    reducer: combineSlices(
      sessionSlice,
      identitySlice,
      workCentersSlice,
      machinesSlice,
      jobFunctionsSlice,
      employeesSlice,
      resourceRatesSlice,
    ),
    middleware: (getDefault) => getDefault({ thunk: { extraArgument: extra } }).concat(recorder),
  })
  await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha' }))
  await vi.waitFor(() => expect(store.getState().identity.status).toBe('ready'))
  return {
    store,
    gateway,
    workCenterGateway,
    machineGateway,
    jobFunctionGateway,
    employeeGateway,
    requestScope,
    actions,
  }
}
