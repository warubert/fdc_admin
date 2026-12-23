import { describe, expect, it } from 'vitest'
import {
  toAvailability,
  toMaterialUsage,
  toOperation,
  toOrder,
  toOrderSummaryList,
  toOutput,
  toOutputPage,
  toRecord,
  toRecordList,
} from './productionDto'
import {
  ENTRY_ID,
  MATERIAL_ID,
  OPERATION_ID,
  ORDER_ID,
  rawAvailability,
  rawConsumption,
  rawLabor,
  rawLoss,
  rawMachine,
  rawOrder,
  rawOutput,
  rawScrap,
  rawSummary,
  rawUsage,
  USER_ID,
  VARIANT_ID,
} from './testing/rawProduction'

describe('toOrderSummaryList', () => {
  it('mapeia o resumo para o domínio', () => {
    expect(toOrderSummaryList([rawSummary()])).toEqual([
      {
        id: ORDER_ID,
        number: 7,
        variantId: VARIANT_ID,
        quantity: 10,
        dueDate: '2026-12-31',
        status: 'draft',
        specificationVersionId: expect.any(String),
        specificationVersionNumber: 3,
        createdAt: '2026-12-20T12:00:00Z',
      },
    ])
  })

  it('prazo nulo é mantido', () => {
    expect(toOrderSummaryList([rawSummary({ due_date: null })])?.[0].dueDate).toBeNull()
  })

  it.each([
    ['não é lista', {}],
    ['estado desconhecido', [rawSummary({ status: 'x' })]],
    ['quantidade decimal', [rawSummary({ quantity: 1.5 })]],
    ['sem número', [rawSummary({ number: undefined })]],
  ])('%s → null', (_name, value) => {
    expect(toOrderSummaryList(value)).toBeNull()
  })
})

describe('toOrder', () => {
  it('mapeia detalhe, materiais, operações, reservas e pausas', () => {
    const order = toOrder(rawOrder())!
    expect(order).toMatchObject({
      id: ORDER_ID,
      note: 'Urgente',
      revision: 2,
      hasStandardCost: true,
      plannedAt: '2026-12-20T12:30:00Z',
      releasedAt: null,
      cancelled: null,
      goodQuantity: 0,
      scrapQuantity: 0,
    })
    expect(order.materials[0]).toEqual({
      position: 1,
      materialId: MATERIAL_ID,
      kind: 'direct_material',
      baseQuantity: '1.5',
      baseUnit: 'm',
      plannedLossPercent: '5',
      requiredQuantity: '15.75',
    })
    expect(order.operations[0]).toMatchObject({
      id: OPERATION_ID,
      name: 'Corte',
      machineId: null,
      plannedMinutes: '35',
      status: 'pending',
    })
    expect(order.reservations[0]).toMatchObject({ status: 'active', consumedQuantity: '0' })
    expect(order.pauses).toEqual([
      { pausedAt: '2026-12-21T10:00:00Z', reason: 'Falta de linha', resumedAt: null },
    ])
  })

  it('hasStandardCost deriva de standard_cost_id', () => {
    expect(toOrder(rawOrder({ standard_cost_id: null }))?.hasStandardCost).toBe(false)
  })

  it('cancelamento guarda só instante e motivo', () => {
    const order = toOrder(
      rawOrder({
        cancelled: { user_id: USER_ID, at: '2026-12-22T00:00:00Z', reason: 'Sem pedido' },
      }),
    )!
    expect(order.cancelled).toEqual({ at: '2026-12-22T00:00:00Z', reason: 'Sem pedido' })
  })

  it('descarta todos os ids de usuário', () => {
    const json = JSON.stringify(
      toOrder(
        rawOrder({
          cancelled: { user_id: USER_ID, at: '2026-12-22T00:00:00Z', reason: 'x' },
          started_by_user_id: USER_ID,
          closed_by_user_id: USER_ID,
          completed_by_user_id: USER_ID,
        }),
      ),
    )
    expect(json).not.toContain(USER_ID)
    expect(json).not.toContain('user')
  })

  it('materiais, operações e reservas ausentes (rascunho) viram listas vazias', () => {
    const order = toOrder(rawOrder({ materials: [], operations: [], reservations: [] }))!
    expect(order.materials).toEqual([])
  })

  it.each([
    ['sem revisão', rawOrder({ revision: undefined })],
    ['pausas ausentes', rawOrder({ pauses: undefined })],
    ['material com decimal inválido', rawOrder({ materials: [{ position: 1 }] })],
    [
      'operação com estado inválido',
      rawOrder({ operations: [{ ...rawOrder().operations[0], status: 'x' }] }),
    ],
    ['peças boas ausentes', rawOrder({ good_quantity: undefined })],
    ['nota com tipo errado', rawOrder({ note: 5 })],
  ])('%s → null', (_name, value) => {
    expect(toOrder(value)).toBeNull()
  })
})

describe('toOperation', () => {
  it('mapeia a operação devolvida pelas transições', () => {
    expect(
      toOperation({
        id: OPERATION_ID,
        sequence: 1,
        name: 'Corte',
        work_center_id: 'c',
        machine_id: null,
        status: 'in_progress',
        started_at: '2026-12-21T10:00:00Z',
        completed_at: null,
        status_changed_at: '2026-12-21T10:00:00Z',
      }),
    ).toEqual({ id: OPERATION_ID, status: 'in_progress' })
  })
  it('formato inválido → null', () => {
    expect(toOperation({ id: 1 })).toBeNull()
  })
})

describe('toAvailability', () => {
  it('mapeia disponível negativo', () => {
    expect(toAvailability(rawAvailability())).toEqual({
      releasable: false,
      materials: [
        {
          materialId: MATERIAL_ID,
          requiredQuantity: '15.75',
          onHand: '10',
          reservedByOthers: '12',
          reservedForOrder: '0',
          availableForOrder: '-2',
          shortage: '17.75',
        },
      ],
    })
  })
  it('decimal inválido → null', () => {
    expect(toAvailability(rawAvailability({ materials: [{ material_id: 'x' }] }))).toBeNull()
  })
})

describe('apontamentos', () => {
  it('consumo', () => {
    expect(toRecord('consumption', rawConsumption())).toEqual({
      kind: 'consumption',
      id: ENTRY_ID,
      recordedAt: '2026-12-21T11:00:00Z',
      reversal: null,
      materialId: MATERIAL_ID,
      quantity: '100',
      unitCode: 'cm',
      baseQuantity: '1',
      fromReservationQuantity: '0.5',
      overPlannedQuantity: '0.5',
      reason: 'Sobra',
      isRework: false,
    })
  })

  it('perda, mão de obra, máquina e refugo', () => {
    expect(toRecord('loss', rawLoss())).toMatchObject({ kind: 'loss', reason: 'Rasgou' })
    expect(toRecord('labor', rawLabor())).toMatchObject({
      kind: 'labor',
      hours: '1.5',
      hasRate: true,
      workDate: '2026-12-21',
    })
    expect(toRecord('machine', rawMachine())).toMatchObject({
      kind: 'machine',
      hasRate: false,
      isRework: true,
    })
    expect(toRecord('scrap', rawScrap())).toMatchObject({
      kind: 'scrap',
      operationId: null,
      quantity: 1,
    })
  })

  it('estorno vira instante e motivo; ids de usuário e de movimento são descartados', () => {
    const record = toRecord(
      'consumption',
      rawConsumption({
        reversed: true,
        reversed_at: '2026-12-22T00:00:00Z',
        reversed_by_user_id: USER_ID,
        reversal_reason: 'Erro',
        return_movement_id: 'm9',
      }),
    )!
    expect(record.reversal).toEqual({ at: '2026-12-22T00:00:00Z', reason: 'Erro' })
    const json = JSON.stringify(record)
    expect(json).not.toContain(USER_ID)
    expect(json).not.toContain('m9')
  })

  it('estornado sem instante → null', () => {
    expect(toRecord('loss', rawLoss({ reversed: true }))).toBeNull()
  })

  it('lista usa items; formato inválido → null', () => {
    expect(toRecordList('scrap', { items: [rawScrap()], limit: 50, offset: 0 })).toHaveLength(1)
    expect(toRecordList('scrap', { items: [{}] })).toBeNull()
    expect(toRecordList('scrap', [])).toBeNull()
  })
})

describe('entregas e uso', () => {
  it('entrega e estorno', () => {
    expect(toOutput(rawOutput())).toEqual({
      id: ENTRY_ID,
      quantity: 4,
      recordedAt: '2026-12-22T09:00:00Z',
      reversal: null,
    })
    expect(
      toOutput(
        rawOutput({
          reversal: {
            reason: 'Erro',
            reversed_by_user_id: USER_ID,
            reversed_at: '2026-12-23T00:00:00Z',
            return_movement_id: 'm',
          },
        }),
      )?.reversal,
    ).toEqual({ at: '2026-12-23T00:00:00Z', reason: 'Erro' })
  })

  it('página de entregas traz o total', () => {
    expect(toOutputPage({ items: [rawOutput()], limit: 50, offset: 0, total: 9 })).toMatchObject({
      total: 9,
    })
    expect(toOutputPage({ items: [], limit: 50, offset: 0 })).toBeNull()
  })

  it('uso de materiais', () => {
    expect(toMaterialUsage({ order_id: ORDER_ID, materials: [rawUsage()] })).toEqual([
      {
        materialId: MATERIAL_ID,
        inSnapshot: true,
        baseUnitCode: 'm',
        requiredQuantity: '15.75',
        reservedQuantity: '15.75',
        consumedFromReservation: '1',
        remainingReserved: '14.75',
        overPlannedConsumed: '0',
        lostQuantity: '2',
      },
    ])
    expect(toMaterialUsage({ materials: [{}] })).toBeNull()
  })
})
