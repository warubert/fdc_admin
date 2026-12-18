import { describe, expect, it } from 'vitest'
import { failResult, okResult } from '../../catalog/application/testing/fakeCategoryGateway'
import {
  deferred,
  ok,
  twoTenantIdentity,
} from '../../identity/application/testing/fakeIdentityGateway'
import { handleForbidden, selectTenant } from '../../identity/application/thunks'
import { setupMaterialsStore } from '../../materials/application/testing/materialsStore'
import type { MaterialMovementRequest } from '../domain/materialStock'
import type { Result } from './ports'
import {
  loadMaterialAvailability,
  loadMaterialBalance,
  loadMaterialMovements,
  MOVEMENTS_PAGE_SIZE,
  recordMaterialMovement,
} from './materialStockThunks'
import {
  createFakeMaterialStockGateway,
  materialAvailability,
  materialMovement,
  STOCK_MATERIAL_ID as ID,
} from './testing/fakeMaterialStockGateway'

const balance = { materialId: ID, quantity: '12.5', unit: 'm' as const }
const request: MaterialMovementRequest = {
  type: 'inbound',
  unitCode: 'cm',
  quantity: '150',
  reason: 'opening_stock',
  note: null,
  unitCost: null,
}

async function switchTenantDuring<T>(
  context: Awaited<ReturnType<typeof setupMaterialsStore>>,
  start: () => Promise<T>,
) {
  const { store, gateway } = context
  gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
  gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
  await store.dispatch(handleForbidden())
  const running = start()
  await store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
  return running
}

describe('loadMaterialBalance', () => {
  it('devolve o saldo e usa o sinal do escopo', async () => {
    const materialStockGateway = createFakeMaterialStockGateway({ getBalance: okResult(balance) })
    const { store, requestScope } = await setupMaterialsStore({ materialStockGateway })
    const result = await store.dispatch(loadMaterialBalance({ materialId: ID }))
    expect(result.payload).toEqual(balance)
    expect(materialStockGateway.calls.getBalance).toEqual([
      { materialId: ID, signal: requestScope.signal() },
    ])
  })

  it.each(['not_found', 'network', 'unexpected', 'unauthorized'] as const)(
    '%s rejeita com o CatalogError',
    async (kind) => {
      const materialStockGateway = createFakeMaterialStockGateway({
        getBalance: failResult(kind),
      })
      const { store } = await setupMaterialsStore({ materialStockGateway })
      const result = await store.dispatch(loadMaterialBalance({ materialId: ID }))
      expect(result.payload).toEqual({ kind })
      expect(result.meta).toMatchObject({ requestStatus: 'rejected', discarded: false })
    },
  )

  it('descarta o resultado quando a loja muda durante a chamada', async () => {
    const pending = deferred<Result<typeof balance>>()
    const materialStockGateway = createFakeMaterialStockGateway({
      getBalance: () => pending.promise,
    })
    const context = await setupMaterialsStore({ materialStockGateway })
    const running = switchTenantDuring(context, async () =>
      context.store.dispatch(loadMaterialBalance({ materialId: ID })),
    )
    pending.resolve(okResult(balance))
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })
})

describe('loadMaterialMovements', () => {
  it('traduz a página em offset com o tamanho de 25', async () => {
    const materialStockGateway = createFakeMaterialStockGateway({
      listMovements: okResult([materialMovement()]),
    })
    const { store, requestScope } = await setupMaterialsStore({ materialStockGateway })
    expect(MOVEMENTS_PAGE_SIZE).toBe(25)
    const result = await store.dispatch(loadMaterialMovements({ materialId: ID, page: 3 }))
    expect(result.payload).toEqual([materialMovement()])
    expect(materialStockGateway.calls.listMovements).toEqual([
      { materialId: ID, page: { limit: 25, offset: 50 }, signal: requestScope.signal() },
    ])
  })

  it('rejeita com o erro', async () => {
    const materialStockGateway = createFakeMaterialStockGateway({
      listMovements: failResult('validation'),
    })
    const { store } = await setupMaterialsStore({ materialStockGateway })
    const result = await store.dispatch(loadMaterialMovements({ materialId: ID, page: 1 }))
    expect(result.payload).toEqual({ kind: 'validation' })
  })

  it('descarta o resultado depois da troca de loja', async () => {
    const pending = deferred<Result<ReturnType<typeof materialMovement>[]>>()
    const materialStockGateway = createFakeMaterialStockGateway({
      listMovements: () => pending.promise,
    })
    const context = await setupMaterialsStore({ materialStockGateway })
    const running = switchTenantDuring(context, async () =>
      context.store.dispatch(loadMaterialMovements({ materialId: ID, page: 1 })),
    )
    pending.resolve(okResult([materialMovement()]))
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })
})

describe('recordMaterialMovement', () => {
  it('envia a chave recebida uma única vez e devolve o movimento', async () => {
    const created = materialMovement({ balanceAfter: '14' })
    const materialStockGateway = createFakeMaterialStockGateway({ record: okResult(created) })
    const { store } = await setupMaterialsStore({ materialStockGateway })
    const result = await store.dispatch(
      recordMaterialMovement({ materialId: ID, request, idempotencyKey: 'chave-x' }),
    )
    expect(result.payload).toEqual(created)
    expect(materialStockGateway.calls.record).toEqual([
      { materialId: ID, request, idempotencyKey: 'chave-x' },
    ])
  })

  it.each(['conflict', 'validation', 'network', 'unexpected', 'unauthorized'] as const)(
    '%s rejeita com o erro, sem repetir o envio',
    async (kind) => {
      const materialStockGateway = createFakeMaterialStockGateway({ record: failResult(kind) })
      const { store } = await setupMaterialsStore({ materialStockGateway })
      const result = await store.dispatch(
        recordMaterialMovement({ materialId: ID, request, idempotencyKey: 'chave-x' }),
      )
      expect(result.payload).toEqual({ kind })
      expect(materialStockGateway.calls.record).toHaveLength(1)
    },
  )

  it('descarta o resultado depois da troca de loja', async () => {
    const pending = deferred<Result<ReturnType<typeof materialMovement>>>()
    const materialStockGateway = createFakeMaterialStockGateway({ record: () => pending.promise })
    const context = await setupMaterialsStore({ materialStockGateway })
    const running = switchTenantDuring(context, async () =>
      context.store.dispatch(
        recordMaterialMovement({ materialId: ID, request, idempotencyKey: 'chave-x' }),
      ),
    )
    pending.resolve(okResult(materialMovement()))
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })
})

describe('loadMaterialAvailability', () => {
  it('devolve a disponibilidade e usa o sinal do escopo', async () => {
    const availability = materialAvailability({ available: '-2.5' })
    const materialStockGateway = createFakeMaterialStockGateway({
      getAvailability: okResult(availability),
    })
    const { store, requestScope } = await setupMaterialsStore({ materialStockGateway })
    const result = await store.dispatch(loadMaterialAvailability({ materialId: ID }))
    expect(result.payload).toEqual(availability)
    expect(materialStockGateway.calls.getAvailability).toEqual([
      { materialId: ID, signal: requestScope.signal() },
    ])
  })

  it('503 rejeita como unavailable', async () => {
    const materialStockGateway = createFakeMaterialStockGateway({
      getAvailability: failResult('unavailable'),
    })
    const { store } = await setupMaterialsStore({ materialStockGateway })
    const result = await store.dispatch(loadMaterialAvailability({ materialId: ID }))
    expect(result.payload).toEqual({ kind: 'unavailable' })
  })

  it('descarta o resultado depois da troca de loja', async () => {
    const pending = deferred<Result<ReturnType<typeof materialAvailability>>>()
    const materialStockGateway = createFakeMaterialStockGateway({
      getAvailability: () => pending.promise,
    })
    const context = await setupMaterialsStore({ materialStockGateway })
    const running = switchTenantDuring(context, async () =>
      context.store.dispatch(loadMaterialAvailability({ materialId: ID })),
    )
    pending.resolve(okResult(materialAvailability()))
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })
})
