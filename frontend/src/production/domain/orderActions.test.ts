import { describe, expect, it } from 'vitest'
import { canQueryAvailability, operationActions, orderActions } from './orderActions'
import { OPERATION_STATUSES, ORDER_STATUSES, type OrderStatus } from './productionOrder'

describe('orderActions', () => {
  const EXPECTED: Record<OrderStatus, string[]> = {
    draft: ['cancel', 'edit', 'plan', 'refresh'],
    planned: ['cancel', 'release'],
    released: ['cancel', 'start'],
    in_progress: ['complete', 'pause', 'record', 'reverse'],
    paused: ['resume'],
    completed: ['close'],
    closed: [],
    cancelled: [],
  }

  it.each(ORDER_STATUSES)('ações permitidas em %s', (status) => {
    expect([...orderActions(status)].sort()).toEqual(EXPECTED[status])
  })
})

describe('operationActions', () => {
  it.each([
    ['pending', ['start']],
    ['in_progress', ['complete', 'pause']],
    ['paused', ['resume']],
    ['completed', []],
  ] as const)('com a ordem em produção, operação %s', (status, expected) => {
    expect([...operationActions('in_progress', status)].sort()).toEqual(expected)
  })

  it.each(ORDER_STATUSES.filter((status) => status !== 'in_progress'))(
    'com a ordem %s nenhuma ação de operação',
    (orderStatus) => {
      for (const status of OPERATION_STATUSES) {
        expect(operationActions(orderStatus, status)).toEqual([])
      }
    },
  )
})

describe('canQueryAvailability', () => {
  it.each([
    ['draft', false],
    ['planned', true],
    ['released', true],
    ['in_progress', true],
    ['paused', true],
    ['completed', true],
    ['closed', true],
    ['cancelled', false],
  ] as const)('%s → %s', (status, expected) => {
    expect(canQueryAvailability(status)).toBe(expected)
  })
})
