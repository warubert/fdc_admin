import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  loadMaterialAvailability,
  loadMaterialBalance,
  loadMaterialMovements,
  recordMaterialMovement,
} from '../application/materialStockThunks'
import {
  materialAvailability,
  materialMovement,
} from '../application/testing/fakeMaterialStockGateway'
import { initialMaterialStockState, materialStockSlice } from './materialStockSlice'

const reducer = materialStockSlice.reducer

describe('materialStockSlice — base', () => {
  it('estado inicial vazio', () => {
    expect(reducer(undefined, { type: 'x' })).toEqual(initialMaterialStockState)
    expect(initialMaterialStockState.materialId).toBeNull()
    expect(initialMaterialStockState.balance.status).toBe('idle')
    expect(initialMaterialStockState.movements.items).toEqual([])
    expect(initialMaterialStockState.availability.status).toBe('idle')
  })

  it.each([
    ['tenantContextReset', tenantContextReset({ reason: 'switch' })],
    ['sessionEnded', sessionEnded({ reason: 'expired' })],
  ])('%s volta ao estado inicial', (_name, action) => {
    const dirty = {
      ...initialMaterialStockState,
      materialId: 'm-1',
      balance: {
        status: 'ready' as const,
        data: { materialId: 'm-1', quantity: '3', unit: 'm' as const },
        error: null,
        requestId: 'r',
      },
    }
    expect(reducer(dirty, action)).toEqual(initialMaterialStockState)
  })
})

const ID = '11111111-1111-4111-8111-111111111111'
const OTHER = '22222222-2222-4222-8222-222222222222'
const balance = (materialId = ID, quantity = '12.5') => ({
  materialId,
  quantity,
  unit: 'm' as const,
})

describe('materialStockSlice — saldo', () => {
  it('pending → loading com materialId e requestId', () => {
    const state = reducer(undefined, loadMaterialBalance.pending('r1', { materialId: ID }))
    expect(state.materialId).toBe(ID)
    expect(state.balance).toMatchObject({ status: 'loading', requestId: 'r1', data: null })
  })

  it('fulfilled com o requestId atual → ready com o saldo', () => {
    let state = reducer(undefined, loadMaterialBalance.pending('r1', { materialId: ID }))
    state = reducer(state, loadMaterialBalance.fulfilled(balance(), 'r1', { materialId: ID }))
    expect(state.balance).toMatchObject({ status: 'ready', data: balance(), error: null })
  })

  it('requestId obsoleto é ignorado', () => {
    let state = reducer(undefined, loadMaterialBalance.pending('r1', { materialId: ID }))
    state = reducer(state, loadMaterialBalance.pending('r2', { materialId: ID }))
    state = reducer(
      state,
      loadMaterialBalance.fulfilled(balance(ID, '1'), 'r1', { materialId: ID }),
    )
    expect(state.balance).toMatchObject({ status: 'loading', requestId: 'r2', data: null })
    state = reducer(
      state,
      loadMaterialBalance.rejected(
        null,
        'r1',
        { materialId: ID },
        { kind: 'network' },
        { discarded: false },
      ),
    )
    expect(state.balance.status).toBe('loading')
  })

  it('rejected → failed com o erro; descartado é ignorado', () => {
    let state = reducer(undefined, loadMaterialBalance.pending('r1', { materialId: ID }))
    state = reducer(
      state,
      loadMaterialBalance.rejected(
        null,
        'r1',
        { materialId: ID },
        { kind: 'unexpected' },
        { discarded: true },
      ),
    )
    expect(state.balance.status).toBe('loading')
    state = reducer(
      state,
      loadMaterialBalance.rejected(
        null,
        'r1',
        { materialId: ID },
        { kind: 'network' },
        { discarded: false },
      ),
    )
    expect(state.balance).toMatchObject({ status: 'failed', error: { kind: 'network' } })
  })

  it('recarregar o mesmo material mantém o saldo anterior, inclusive após falha', () => {
    let state = reducer(undefined, loadMaterialBalance.pending('r1', { materialId: ID }))
    state = reducer(state, loadMaterialBalance.fulfilled(balance(), 'r1', { materialId: ID }))
    state = reducer(state, loadMaterialBalance.pending('r2', { materialId: ID }))
    expect(state.balance).toMatchObject({ status: 'loading', data: balance() })
    state = reducer(
      state,
      loadMaterialBalance.rejected(
        null,
        'r2',
        { materialId: ID },
        { kind: 'network' },
        { discarded: false },
      ),
    )
    expect(state.balance).toMatchObject({ status: 'failed', data: balance() })
  })

  it('trocar de material limpa os dados do anterior', () => {
    let state = reducer(undefined, loadMaterialBalance.pending('r1', { materialId: ID }))
    state = reducer(state, loadMaterialBalance.fulfilled(balance(), 'r1', { materialId: ID }))
    state = reducer(
      state,
      loadMaterialMovements.fulfilled([materialMovement()], 'r3', { materialId: ID, page: 1 }),
    )
    state = reducer(state, loadMaterialBalance.pending('r4', { materialId: OTHER }))
    expect(state.materialId).toBe(OTHER)
    expect(state.balance).toMatchObject({ status: 'loading', data: null })
    expect(state.movements.items).toEqual([])
    expect(state.availability.data).toBeNull()
  })
})

describe('materialStockSlice — histórico', () => {
  it('pending limpa os itens e guarda a página; fulfilled aplica e calcula hasNext', () => {
    let state = reducer(undefined, loadMaterialMovements.pending('m1', { materialId: ID, page: 2 }))
    expect(state.movements).toMatchObject({ page: 2, status: 'loading', items: [], hasNext: false })
    const full = Array.from({ length: 25 }, (_, i) => materialMovement({ id: `x${i}` }))
    state = reducer(state, loadMaterialMovements.fulfilled(full, 'm1', { materialId: ID, page: 2 }))
    expect(state.movements).toMatchObject({ status: 'ready', hasNext: true })
    expect(state.movements.items).toHaveLength(25)
    state = reducer(state, loadMaterialMovements.pending('m2', { materialId: ID, page: 3 }))
    state = reducer(
      state,
      loadMaterialMovements.fulfilled([materialMovement()], 'm2', { materialId: ID, page: 3 }),
    )
    expect(state.movements.hasNext).toBe(false)
  })

  it('requestId obsoleto e descartado são ignorados; falha guarda o erro', () => {
    let state = reducer(undefined, loadMaterialMovements.pending('m1', { materialId: ID, page: 1 }))
    state = reducer(state, loadMaterialMovements.pending('m2', { materialId: ID, page: 1 }))
    state = reducer(
      state,
      loadMaterialMovements.fulfilled([materialMovement()], 'm1', { materialId: ID, page: 1 }),
    )
    expect(state.movements.status).toBe('loading')
    state = reducer(
      state,
      loadMaterialMovements.rejected(
        null,
        'm2',
        { materialId: ID, page: 1 },
        { kind: 'network' },
        { discarded: true },
      ),
    )
    expect(state.movements.status).toBe('loading')
    state = reducer(
      state,
      loadMaterialMovements.rejected(
        null,
        'm2',
        { materialId: ID, page: 1 },
        { kind: 'network' },
        { discarded: false },
      ),
    )
    expect(state.movements).toMatchObject({ status: 'failed', error: { kind: 'network' } })
  })
})

describe('materialStockSlice — registro', () => {
  it('fulfilled grava o saldo na unidade-base a partir de balanceAfter', () => {
    let state = reducer(undefined, loadMaterialBalance.pending('r1', { materialId: ID }))
    state = reducer(state, loadMaterialBalance.fulfilled(balance(), 'r1', { materialId: ID }))
    const arg = {
      materialId: ID,
      idempotencyKey: 'k',
      request: {
        type: 'inbound' as const,
        unitCode: 'cm' as const,
        quantity: '150',
        reason: 'opening_stock' as const,
        note: null,
        unitCost: null,
      },
    }
    state = reducer(
      state,
      recordMaterialMovement.fulfilled(
        materialMovement({ balanceAfter: '14', baseUnit: 'm', inputUnit: 'cm' }),
        'r9',
        arg,
      ),
    )
    expect(state.balance).toMatchObject({
      status: 'ready',
      data: { materialId: ID, quantity: '14', unit: 'm' },
    })
  })
})

describe('materialStockSlice — disponibilidade', () => {
  it('loading, ready e failed, ignorando obsoletos e descartados', () => {
    let state = reducer(undefined, loadMaterialAvailability.pending('a1', { materialId: ID }))
    expect(state.availability).toMatchObject({ status: 'loading', requestId: 'a1' })
    state = reducer(state, loadMaterialAvailability.pending('a2', { materialId: ID }))
    state = reducer(
      state,
      loadMaterialAvailability.fulfilled(materialAvailability(), 'a1', { materialId: ID }),
    )
    expect(state.availability.status).toBe('loading')
    state = reducer(
      state,
      loadMaterialAvailability.fulfilled(materialAvailability({ available: '-2.5' }), 'a2', {
        materialId: ID,
      }),
    )
    expect(state.availability).toMatchObject({ status: 'ready' })
    expect(state.availability.data?.available).toBe('-2.5')
    state = reducer(state, loadMaterialAvailability.pending('a3', { materialId: ID }))
    state = reducer(
      state,
      loadMaterialAvailability.rejected(
        null,
        'a3',
        { materialId: ID },
        { kind: 'unavailable' },
        { discarded: true },
      ),
    )
    expect(state.availability.status).toBe('loading')
    state = reducer(
      state,
      loadMaterialAvailability.rejected(
        null,
        'a3',
        { materialId: ID },
        { kind: 'unavailable' },
        { discarded: false },
      ),
    )
    expect(state.availability).toMatchObject({ status: 'failed', error: { kind: 'unavailable' } })
  })
})
