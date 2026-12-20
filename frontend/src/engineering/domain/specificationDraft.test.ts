import { describe, expect, it } from 'vitest'
import {
  ITEM_MAX,
  NAME_MAX,
  NOTES_MAX,
  OPERATION_MAX,
  normalizeNotes,
  toItemInput,
  toOperationInput,
  validateItemDraft,
  validateNotes,
  validateOperationDraft,
  type ItemDraft,
  type OperationDraft,
} from './specificationDraft'

const itemDraft = (overrides: Partial<ItemDraft> = {}): ItemDraft => ({
  materialId: 'm1',
  kind: 'direct_material',
  quantity: '1,5',
  unit: 'm',
  plannedLossPercent: '0',
  ...overrides,
})

const itemContext = {
  otherMaterialIds: ['m2'],
  allowedUnits: ['m', 'cm'] as const,
  itemCount: 1,
  editing: false,
}

describe('validateItemDraft', () => {
  it('rascunho válido não tem erros', () => {
    expect(validateItemDraft(itemDraft(), itemContext)).toEqual({})
  })

  it('material obrigatório e repetido', () => {
    expect(validateItemDraft(itemDraft({ materialId: null }), itemContext).materialId).toBe(
      'required',
    )
    expect(validateItemDraft(itemDraft({ materialId: 'm2' }), itemContext).materialId).toBe(
      'duplicate',
    )
  })

  it('quantidade: vazia, negativa, inválida, casas demais, zero e ambígua', () => {
    const quantity = (text: string) =>
      validateItemDraft(itemDraft({ quantity: text }), itemContext).quantity
    expect(quantity('')).toBe('required')
    expect(quantity('-1')).toBe('negative')
    expect(quantity('abc')).toBe('invalid')
    expect(quantity('1,1234567')).toBe('too_many_decimals')
    expect(quantity('0')).toBe('not_positive')
    expect(quantity('0,000')).toBe('not_positive')
    expect(quantity('1.234')).toBe('ambiguous_dot')
    expect(quantity('0,000001')).toBeUndefined()
    expect(quantity('1.5')).toBeUndefined()
  })

  it('unidade obrigatória e dentro das permitidas', () => {
    expect(validateItemDraft(itemDraft({ unit: null }), itemContext).unit).toBe('required')
    expect(validateItemDraft(itemDraft({ unit: 'kg' }), itemContext).unit).toBe('not_allowed')
    expect(
      validateItemDraft(itemDraft({ unit: 'kg' }), { ...itemContext, allowedUnits: null }).unit,
    ).toBeUndefined()
  })

  it('perda: até 4 casas e abaixo de 100', () => {
    const loss = (text: string) =>
      validateItemDraft(itemDraft({ plannedLossPercent: text }), itemContext).plannedLossPercent
    expect(loss('')).toBe('required')
    expect(loss('100')).toBe('too_high')
    expect(loss('99,9999')).toBeUndefined()
    expect(loss('1,12345')).toBe('too_many_decimals')
    expect(loss('-1')).toBe('negative')
    expect(loss('0')).toBeUndefined()
  })

  it('limite de itens só na inclusão', () => {
    const full = { ...itemContext, itemCount: ITEM_MAX }
    expect(validateItemDraft(itemDraft(), full).form).toBe('too_many_items')
    expect(validateItemDraft(itemDraft(), { ...full, editing: true }).form).toBeUndefined()
  })
})

describe('toItemInput', () => {
  it('normaliza decimais com ponto', () => {
    expect(toItemInput(itemDraft({ quantity: '1.234,5', plannedLossPercent: '2,5' }))).toEqual({
      materialId: 'm1',
      kind: 'direct_material',
      quantity: '1234.5',
      unit: 'm',
      plannedLossPercent: '2.5',
    })
  })

  it('inválido → null', () => {
    expect(toItemInput(itemDraft({ quantity: 'abc' }))).toBeNull()
    expect(toItemInput(itemDraft({ materialId: null }))).toBeNull()
    expect(toItemInput(itemDraft({ unit: null }))).toBeNull()
  })
})

const opDraft = (overrides: Partial<OperationDraft> = {}): OperationDraft => ({
  sequence: '10',
  name: 'Corte',
  workCenterId: 'c1',
  machineId: null,
  setupMinutes: '5',
  runMinutesPerUnit: '1,5',
  ...overrides,
})
const opContext = { otherSequences: [20], operationCount: 1, editing: false }

describe('validateOperationDraft', () => {
  it('rascunho válido não tem erros', () => {
    expect(validateOperationDraft(opDraft(), opContext)).toEqual({})
  })

  it('sequência', () => {
    const sequence = (text: string) =>
      validateOperationDraft(opDraft({ sequence: text }), opContext).sequence
    expect(sequence('')).toBe('required')
    expect(sequence('1,5')).toBe('invalid')
    expect(sequence('abc')).toBe('invalid')
    expect(sequence('0')).toBe('out_of_range')
    expect(sequence('10000')).toBe('out_of_range')
    expect(sequence('9999')).toBeUndefined()
    expect(sequence('1')).toBeUndefined()
    expect(sequence('20')).toBe('duplicate')
    expect(sequence('020')).toBe('duplicate')
  })

  it('nome: obrigatório, tamanho e caracteres de controle; espaços das pontas removidos', () => {
    const name = (text: string) => validateOperationDraft(opDraft({ name: text }), opContext).name
    expect(name('   ')).toBe('required')
    expect(name('a'.repeat(NAME_MAX))).toBeUndefined()
    expect(name('a'.repeat(NAME_MAX + 1))).toBe('too_long')
    expect(name(`  ${'a'.repeat(NAME_MAX)}  `)).toBeUndefined()
    expect(name('Corte\u0007')).toBe('invalid_chars')
    expect(name('Corte\nfino')).toBe('invalid_chars')
  })

  it('centro obrigatório', () => {
    expect(validateOperationDraft(opDraft({ workCenterId: null }), opContext).workCenterId).toBe(
      'required',
    )
  })

  it('minutos: até 6 casas e zero permitido', () => {
    const errors = validateOperationDraft(
      opDraft({ setupMinutes: '', runMinutesPerUnit: '1,1234567' }),
      opContext,
    )
    expect(errors.setupMinutes).toBe('required')
    expect(errors.runMinutesPerUnit).toBe('too_many_decimals')
    expect(
      validateOperationDraft(
        opDraft({ setupMinutes: '0', runMinutesPerUnit: '0,000001' }),
        opContext,
      ),
    ).toEqual({})
  })

  it('ambos os tempos zero', () => {
    const errors = validateOperationDraft(
      opDraft({ setupMinutes: '0', runMinutesPerUnit: '0,0' }),
      opContext,
    )
    expect(errors.form).toBe('both_times_zero')
  })

  it('limite de operações só na inclusão', () => {
    const full = { ...opContext, operationCount: OPERATION_MAX }
    expect(validateOperationDraft(opDraft(), full).form).toBe('too_many_operations')
    expect(validateOperationDraft(opDraft(), { ...full, editing: true }).form).toBeUndefined()
  })
})

describe('toOperationInput', () => {
  it('normaliza sequência, nome e decimais', () => {
    expect(
      toOperationInput(opDraft({ sequence: '010', name: '  Corte  ', machineId: 'mq1' })),
    ).toEqual({
      sequence: 10,
      name: 'Corte',
      workCenterId: 'c1',
      machineId: 'mq1',
      setupMinutes: '5',
      runMinutesPerUnit: '1.5',
    })
  })

  it('sem máquina envia null; inválido → null', () => {
    expect(toOperationInput(opDraft())?.machineId).toBeNull()
    expect(toOperationInput(opDraft({ sequence: 'x' }))).toBeNull()
    expect(toOperationInput(opDraft({ workCenterId: null }))).toBeNull()
    expect(toOperationInput(opDraft({ setupMinutes: 'x' }))).toBeNull()
  })
})

describe('observação', () => {
  it('limite de 1.000 caracteres', () => {
    expect(validateNotes('a'.repeat(NOTES_MAX))).toBeNull()
    expect(validateNotes('a'.repeat(NOTES_MAX + 1))).toBe('too_long')
  })

  it('vazia ou só espaços vira null', () => {
    expect(normalizeNotes('')).toBeNull()
    expect(normalizeNotes('   ')).toBeNull()
    expect(normalizeNotes('  Tecido  ')).toBe('Tecido')
  })
})
