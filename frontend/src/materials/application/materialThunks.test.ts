import { describe, expect, it } from 'vitest'
import {
  deferred,
  ok,
  twoTenantIdentity,
} from '../../identity/application/testing/fakeIdentityGateway'
import { handleForbidden, selectTenant } from '../../identity/application/thunks'
import {
  changeMaterialStatus,
  createMaterial,
  enableConversion,
  loadMaterial,
  loadMaterialPage,
  loadMaterialUnits,
  removeConversion,
  setMaterialUnitCost,
  updateMaterial,
} from './materialThunks'
import type { Result } from './ports'
import {
  conversion,
  createFakeMaterialGateway,
  failResult,
  MATERIAL_ID,
  materialDetails,
  materials,
  okResult,
  paginateMaterials,
  UNITS,
} from './testing/fakeMaterialGateway'
import { setupMaterialsStore } from './testing/materialsStore'

const setup = (gw = createFakeMaterialGateway()) => setupMaterialsStore({ materialGateway: gw })
const createInput = { name: 'Tecido', categoryId: 'c1', baseUnit: 'm' } as const
const updateInput = { name: 'Novo', categoryId: 'c2' }

describe('consultas', () => {
  it('loadMaterialUnits devolve as unidades', async () => {
    const { store, materialGateway, requestScope } = await setup()
    const result = await store.dispatch(loadMaterialUnits())
    expect(result.payload).toEqual(UNITS)
    expect(materialGateway.calls.listUnits[0].signal).toBe(requestScope.signal())
  })

  it('loadMaterialPage envia página, deslocamento e filtro', async () => {
    const all = materials(30)
    const { store, materialGateway } = await setup(
      createFakeMaterialGateway({ list: paginateMaterials(all) }),
    )
    const result = await store.dispatch(loadMaterialPage({ page: 2, status: 'inactive' }))
    expect(result.payload).toEqual(all.slice(25))
    expect(materialGateway.calls.list[0]).toMatchObject({
      limit: 25,
      offset: 25,
      status: 'inactive',
    })
  })

  it('loadMaterial devolve os detalhes', async () => {
    const { store, materialGateway } = await setup()
    const result = await store.dispatch(loadMaterial({ id: MATERIAL_ID }))
    expect(result.payload).toEqual(materialDetails({ id: MATERIAL_ID }))
    expect(materialGateway.calls.get[0].id).toBe(MATERIAL_ID)
  })

  it('rejeita com o erro do gateway', async () => {
    const { store } = await setup(createFakeMaterialGateway({ get: failResult('not_found') }))
    const result = await store.dispatch(loadMaterial({ id: MATERIAL_ID }))
    expect(result.payload).toEqual({ kind: 'not_found' })
    expect(result.meta).toMatchObject({ discarded: false })
  })
})

describe('mutações', () => {
  it('enviam os dados uma vez e devolvem o resultado do servidor', async () => {
    const { store, materialGateway } = await setup()
    const created = await store.dispatch(createMaterial(createInput))
    expect(createMaterial.fulfilled.match(created)).toBe(true)
    await store.dispatch(updateMaterial({ id: MATERIAL_ID, input: updateInput }))
    await store.dispatch(changeMaterialStatus({ id: MATERIAL_ID, status: 'inactive' }))
    const enabled = await store.dispatch(enableConversion({ id: MATERIAL_ID, unitCode: 'cm' }))
    await store.dispatch(removeConversion({ id: MATERIAL_ID, unitCode: 'cm' }))
    await store.dispatch(setMaterialUnitCost({ id: MATERIAL_ID, unitCost: '12.5' }))
    await store.dispatch(setMaterialUnitCost({ id: MATERIAL_ID, unitCost: null }))
    expect(enabled.payload).toEqual(conversion({ unitCode: 'cm', factorToBase: '0.010000' }))
    expect(materialGateway.calls.create).toEqual([createInput])
    expect(materialGateway.calls.update).toEqual([{ id: MATERIAL_ID, input: updateInput }])
    expect(materialGateway.calls.setStatus).toEqual([{ id: MATERIAL_ID, status: 'inactive' }])
    expect(materialGateway.calls.addConversion).toEqual([{ id: MATERIAL_ID, unitCode: 'cm' }])
    expect(materialGateway.calls.removeConversion).toEqual([{ id: MATERIAL_ID, unitCode: 'cm' }])
    expect(materialGateway.calls.setUnitCost).toEqual([
      { id: MATERIAL_ID, unitCost: '12.5' },
      { id: MATERIAL_ID, unitCost: null },
    ])
  })

  it.each([
    ['create', (s: Store) => s.dispatch(createMaterial(createInput))],
    ['update', (s: Store) => s.dispatch(updateMaterial({ id: MATERIAL_ID, input: updateInput }))],
    [
      'setStatus',
      (s: Store) => s.dispatch(changeMaterialStatus({ id: MATERIAL_ID, status: 'inactive' })),
    ],
    [
      'addConversion',
      (s: Store) => s.dispatch(enableConversion({ id: MATERIAL_ID, unitCode: 'cm' })),
    ],
    [
      'removeConversion',
      (s: Store) => s.dispatch(removeConversion({ id: MATERIAL_ID, unitCode: 'cm' })),
    ],
    [
      'setUnitCost',
      (s: Store) => s.dispatch(setMaterialUnitCost({ id: MATERIAL_ID, unitCost: '1' })),
    ],
  ] as const)('%s não repete depois de falha de rede', async (method, run) => {
    const gw = createFakeMaterialGateway({ [method]: failResult('network') })
    const { store } = await setup(gw)
    const result = await run(store)
    expect(result.payload).toEqual({ kind: 'network' })
    expect(gw.calls[method]).toHaveLength(1)
  })
})

type Store = Awaited<ReturnType<typeof setup>>['store']
type Run = (store: Store) => Promise<{ type: string; payload?: unknown; meta: unknown }>

const RUNS: Record<string, [string, Run]> = {
  loadMaterialUnits: ['listUnits', (s) => s.dispatch(loadMaterialUnits())],
  loadMaterialPage: ['list', (s) => s.dispatch(loadMaterialPage({ page: 1, status: null }))],
  loadMaterial: ['get', (s) => s.dispatch(loadMaterial({ id: MATERIAL_ID }))],
  createMaterial: ['create', (s) => s.dispatch(createMaterial(createInput))],
  updateMaterial: [
    'update',
    (s) => s.dispatch(updateMaterial({ id: MATERIAL_ID, input: updateInput })),
  ],
  changeMaterialStatus: [
    'setStatus',
    (s) => s.dispatch(changeMaterialStatus({ id: MATERIAL_ID, status: 'active' })),
  ],
  enableConversion: [
    'addConversion',
    (s) => s.dispatch(enableConversion({ id: MATERIAL_ID, unitCode: 'cm' })),
  ],
  removeConversion: [
    'removeConversion',
    (s) => s.dispatch(removeConversion({ id: MATERIAL_ID, unitCode: 'cm' })),
  ],
  setMaterialUnitCost: [
    'setUnitCost',
    (s) => s.dispatch(setMaterialUnitCost({ id: MATERIAL_ID, unitCost: '1' })),
  ],
}

describe('descarte na troca de loja', () => {
  it.each(Object.keys(RUNS))('%s descarta o resultado', async (name) => {
    const [method, run] = RUNS[name]
    const pending = deferred<Result<unknown>>()
    const gw = createFakeMaterialGateway()
    gw.respond(method as never, (() => pending.promise) as never)
    const context = await setup(gw)
    context.gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
    context.gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    await context.store.dispatch(handleForbidden())
    const running = run(context.store)
    await context.store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(okResult(undefined) as Result<unknown>)
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })
})

describe('403', () => {
  it.each(Object.keys(RUNS))('%s recarrega as permissões antes de rejeitar', async (name) => {
    const [method, run] = RUNS[name]
    const gw = createFakeMaterialGateway({ [method]: failResult('forbidden') })
    const { store, gateway, actions } = await setup(gw)
    const before = gateway.calls.getIdentity.length
    const result = await run(store)
    expect(result.payload).toEqual({ kind: 'forbidden' })
    expect(gateway.calls.getIdentity.length).toBe(before + 1)
    const types = actions.map((action) => action.type)
    expect(types.indexOf('identity/handleForbidden/pending')).toBeLessThan(
      types.indexOf(result.type),
    )
  })
})
