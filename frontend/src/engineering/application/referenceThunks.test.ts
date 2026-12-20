import { describe, expect, it } from 'vitest'
import type { Result } from '../../catalog/application/ports'
import type { Material } from '../../materials/domain/material'
import {
  createFakeProductGateway,
  products,
} from '../../catalog/application/testing/fakeProductGateway'
import {
  createFakeVariantGateway,
  paginateVariants,
  variants,
} from '../../catalog/application/testing/fakeVariantGateway'
import {
  deferred,
  ok,
  twoTenantIdentity,
} from '../../identity/application/testing/fakeIdentityGateway'
import { handleForbidden, selectTenant } from '../../identity/application/thunks'
import {
  conversion,
  createFakeMaterialGateway,
  failResult as materialFail,
  materialDetails,
  materials,
  okResult as materialOk,
  paginateMaterials,
} from '../../materials/application/testing/fakeMaterialGateway'
import {
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  machines,
  paginate as paginateResources,
  workCenters,
} from '../../resources/application/testing/fakeResourceGateways'
import {
  loadCopyProducts,
  loadCopyVariants,
  loadCopyVersions,
  loadMachineReferences,
  loadMaterialReferences,
  loadMaterialUnits,
  loadWorkCenterReferences,
} from './referenceThunks'
import {
  createFakeSpecificationGateway,
  failResult,
  paginate,
  summaries,
  VARIANT_ID,
} from './testing/fakeSpecificationGateway'
import { setupEngineeringStore } from './testing/engineeringStore'

type Payload = { items: unknown[]; truncated: boolean }

describe('índices de materiais, centros e máquinas', () => {
  it.each([
    [0, 1, false],
    [100, 2, false],
    [250, 3, false],
    [1_050, 10, true],
  ])('materiais: %i itens → %i consultas (truncated=%s)', async (total, calls, truncated) => {
    const materialGateway = createFakeMaterialGateway({ list: paginateMaterials(materials(total)) })
    const { store } = await setupEngineeringStore({ materialGateway })
    const result = await store.dispatch(loadMaterialReferences())
    const payload = result.payload as Payload
    expect(payload.items).toHaveLength(Math.min(total, 1_000))
    expect(payload.truncated).toBe(truncated)
    expect(materialGateway.calls.list).toHaveLength(calls)
    expect(
      materialGateway.calls.list.every((page) => page.limit === 100 && page.status === null),
    ).toBe(true)
    expect(materialGateway.calls.list[0].signal).toBeInstanceOf(AbortSignal)
  })

  it('centros: páginas de 100 sem filtro de estado', async () => {
    const workCenterGateway = createFakeWorkCenterGateway({
      list: paginateResources(workCenters(130)),
    })
    const { store } = await setupEngineeringStore({ workCenterGateway })
    const result = await store.dispatch(loadWorkCenterReferences())
    expect((result.payload as Payload).items).toHaveLength(130)
    expect(workCenterGateway.calls.list).toHaveLength(2)
    expect(workCenterGateway.calls.list[0][0]).toEqual({ limit: 100, offset: 0, status: null })
  })

  it('máquinas: sem filtro de estado nem de centro', async () => {
    const machineGateway = createFakeMachineGateway({ list: paginateResources(machines(5)) })
    const { store } = await setupEngineeringStore({ machineGateway })
    const result = await store.dispatch(loadMachineReferences())
    expect((result.payload as Payload).items).toHaveLength(5)
    expect(machineGateway.calls.list[0][0]).toEqual({
      limit: 100,
      offset: 0,
      status: null,
      workCenterId: null,
    })
  })

  it('o erro interrompe o carregamento, só com o tipo do erro', async () => {
    const materialGateway = createFakeMaterialGateway({
      list: (page) =>
        page.offset === 100 ? materialFail('network') : paginateMaterials(materials(250))(page),
    })
    const { store } = await setupEngineeringStore({ materialGateway })
    const result = await store.dispatch(loadMaterialReferences())
    expect(result.payload).toEqual({ kind: 'network' })
    expect(materialGateway.calls.list).toHaveLength(2)
  })
})

describe('loadMaterialUnits', () => {
  it('unidades = base + conversões, sem repetir', async () => {
    const materialGateway = createFakeMaterialGateway({
      get: materialOk(
        materialDetails({ baseUnit: 'm' }, [
          conversion({ unitCode: 'cm', baseUnit: 'm', factorToBase: '0.010000' }),
          conversion({ unitCode: 'm', baseUnit: 'm', factorToBase: '1.000000' }),
        ]),
      ),
    })
    const { store } = await setupEngineeringStore({ materialGateway })
    const result = await store.dispatch(loadMaterialUnits({ materialId: 'mat-1' }))
    expect(result.payload).toEqual(['m', 'cm'])
    expect(materialGateway.calls.get[0].id).toBe('mat-1')
  })

  it('sem conversões, só a base', async () => {
    const materialGateway = createFakeMaterialGateway({
      get: materialOk({ material: materialDetails({ baseUnit: 'kg' }).material, conversions: [] }),
    })
    const { store } = await setupEngineeringStore({ materialGateway })
    const result = await store.dispatch(loadMaterialUnits({ materialId: 'mat-1' }))
    expect(result.payload).toEqual(['kg'])
  })

  it('erro vira rejeição com o tipo', async () => {
    const materialGateway = createFakeMaterialGateway({ get: materialFail('not_found') })
    const { store } = await setupEngineeringStore({ materialGateway })
    const result = await store.dispatch(loadMaterialUnits({ materialId: 'mat-1' }))
    expect(result.payload).toEqual({ kind: 'not_found' })
  })
})

describe('carregadores do diálogo de cópia', () => {
  it('produtos: páginas de 100, teto 1.000 e truncated', async () => {
    const productGateway = createFakeProductGateway({
      list: ({ limit, offset }) => ({
        ok: true,
        value: products(1_200).slice(offset, offset + limit),
      }),
    })
    const { store } = await setupEngineeringStore({ productGateway })
    const result = await store.dispatch(loadCopyProducts())
    const payload = result.payload as Payload
    expect(payload.items).toHaveLength(1_000)
    expect(payload.truncated).toBe(true)
    expect(productGateway.calls.list).toHaveLength(10)
    expect(productGateway.calls.list[0]).toMatchObject({ limit: 100, status: null })
  })

  it('variantes do produto: páginas de 100', async () => {
    const variantGateway = createFakeVariantGateway({ list: paginateVariants(variants(130)) })
    const { store } = await setupEngineeringStore({ variantGateway })
    const result = await store.dispatch(loadCopyVariants({ productId: 'p-1' }))
    expect((result.payload as Payload).items).toHaveLength(130)
    expect(variantGateway.calls.list).toHaveLength(2)
    expect(variantGateway.calls.list[0]).toMatchObject({ productId: 'p-1', limit: 100, offset: 0 })
  })

  it('versões da variante de origem: páginas de 100, teto 1.000', async () => {
    const specificationGateway = createFakeSpecificationGateway({
      listVersions: paginate(summaries(1_100)),
    })
    const { store } = await setupEngineeringStore({ specificationGateway })
    const result = await store.dispatch(loadCopyVersions({ variantId: VARIANT_ID }))
    const payload = result.payload as Payload
    expect(payload.items).toHaveLength(1_000)
    expect(payload.truncated).toBe(true)
    expect(specificationGateway.calls.listVersions[0][1]).toEqual({ limit: 100, offset: 0 })
    expect(specificationGateway.calls.listVersions).toHaveLength(10)
  })

  it('erro de carregamento', async () => {
    const specificationGateway = createFakeSpecificationGateway({
      listVersions: failResult('not_found'),
    })
    const { store } = await setupEngineeringStore({ specificationGateway })
    const result = await store.dispatch(loadCopyVersions({ variantId: VARIANT_ID }))
    expect(result.payload).toEqual({ kind: 'not_found' })
  })
})

describe('descarte na troca de loja e 403', () => {
  it('o índice de materiais é descartado depois da troca', async () => {
    const pending = deferred<Result<Material[]>>()
    const materialGateway = createFakeMaterialGateway({ list: () => pending.promise })
    const context = await setupEngineeringStore({ materialGateway })
    context.gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
    context.gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    await context.store.dispatch(handleForbidden())
    const running = context.store.dispatch(loadMaterialReferences())
    await context.store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(materialOk([]))
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })

  it('403 recarrega as permissões antes de rejeitar', async () => {
    const materialGateway = createFakeMaterialGateway({ list: materialFail('forbidden') })
    const { store, gateway } = await setupEngineeringStore({ materialGateway })
    const before = gateway.calls.getIdentity.length
    const result = await store.dispatch(loadMaterialReferences())
    expect(result.payload).toEqual({ kind: 'forbidden' })
    expect(gateway.calls.getIdentity.length).toBe(before + 1)
  })
})
