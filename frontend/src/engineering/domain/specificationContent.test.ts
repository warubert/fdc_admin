import { describe, expect, it } from 'vitest'
import type { ItemInput, OperationInput, SpecificationVersion } from './specification'
import {
  toContentRequest,
  withItemAdded,
  withItemRemoved,
  withItemReplaced,
  withNotes,
  withOperationAdded,
  withOperationRemoved,
  withOperationReplaced,
} from './specificationContent'

const version: SpecificationVersion = {
  id: 'ver-1',
  variantId: 'var-1',
  versionNumber: 3,
  status: 'draft',
  revision: 7,
  origin: 'empty',
  sourceVersionId: null,
  notes: 'Obs',
  createdAt: '2026-12-01T10:00:00Z',
  approvedAt: null,
  obsoletedAt: null,
  items: [
    {
      position: 1,
      materialId: 'm1',
      kind: 'direct_material',
      quantity: '1.500000',
      unit: 'cm',
      baseUnit: 'm',
      baseQuantity: '0.015',
      plannedLossPercent: '5.0000',
      grossBaseQuantity: '0.01575',
    },
    {
      position: 2,
      materialId: 'm2',
      kind: 'packaging',
      quantity: '2',
      unit: 'unit',
      baseUnit: 'unit',
      baseQuantity: '2',
      plannedLossPercent: '0',
      grossBaseQuantity: '2',
    },
  ],
  operations: [
    {
      sequence: 10,
      name: 'Corte',
      workCenterId: 'c1',
      machineId: null,
      setupMinutes: '5',
      runMinutesPerUnit: '1.5',
    },
    {
      sequence: 20,
      name: 'Costura',
      workCenterId: 'c2',
      machineId: 'mq1',
      setupMinutes: '0',
      runMinutesPerUnit: '3',
    },
  ],
}

const newItem: ItemInput = {
  materialId: 'm3',
  kind: 'direct_material',
  quantity: '4',
  unit: 'm',
  plannedLossPercent: '0',
}
const newOperation: OperationInput = {
  sequence: 30,
  name: 'Acabamento',
  workCenterId: 'c1',
  machineId: null,
  setupMinutes: '0',
  runMinutesPerUnit: '1',
}

describe('toContentRequest', () => {
  it('remove campos derivados, preserva ordem e revision', () => {
    const request = toContentRequest(version)
    expect(request.revision).toBe(7)
    expect(request.notes).toBe('Obs')
    expect(request.items).toEqual([
      {
        materialId: 'm1',
        kind: 'direct_material',
        quantity: '1.500000',
        unit: 'cm',
        plannedLossPercent: '5.0000',
      },
      {
        materialId: 'm2',
        kind: 'packaging',
        quantity: '2',
        unit: 'unit',
        plannedLossPercent: '0',
      },
    ])
    for (const item of request.items) {
      expect(item).not.toHaveProperty('position')
      expect(item).not.toHaveProperty('baseUnit')
      expect(item).not.toHaveProperty('baseQuantity')
      expect(item).not.toHaveProperty('grossBaseQuantity')
    }
    expect(request.operations.map((operation) => operation.sequence)).toEqual([10, 20])
    expect(request.operations[0].machineId).toBeNull()
  })
})

describe('transformações puras', () => {
  const base = toContentRequest(version)

  it('inclui no fim', () => {
    expect(withItemAdded(base, newItem).items.map((item) => item.materialId)).toEqual([
      'm1',
      'm2',
      'm3',
    ])
    expect(withOperationAdded(base, newOperation).operations.map((op) => op.sequence)).toEqual([
      10, 20, 30,
    ])
  })

  it('substitui por índice mantendo a ordem', () => {
    const changed = withItemReplaced(base, 0, newItem)
    expect(changed.items.map((item) => item.materialId)).toEqual(['m3', 'm2'])
    expect(withOperationReplaced(base, 1, newOperation).operations.map((op) => op.name)).toEqual([
      'Corte',
      'Acabamento',
    ])
  })

  it('remove por índice', () => {
    expect(withItemRemoved(base, 0).items.map((item) => item.materialId)).toEqual(['m2'])
    expect(withOperationRemoved(base, 1).operations.map((op) => op.name)).toEqual(['Corte'])
  })

  it('troca a observação, inclusive por null', () => {
    expect(withNotes(base, 'Nova').notes).toBe('Nova')
    expect(withNotes(base, null).notes).toBeNull()
  })

  it('preserva o revision e não muta a entrada', () => {
    const snapshot = JSON.stringify(base)
    const changed = withItemAdded(withNotes(base, 'x'), newItem)
    withItemRemoved(base, 0)
    withOperationReplaced(base, 0, newOperation)
    expect(changed.revision).toBe(7)
    expect(JSON.stringify(base)).toBe(snapshot)
  })
})
