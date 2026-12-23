import { describe, expect, it } from 'vitest'
import {
  validateConsumptionDraft,
  validateLaborDraft,
  validateLossDraft,
  validateMachineDraft,
  validateOutputQuantity,
  validateScrapDraft,
} from './recordDrafts'

const MATERIAL = '11111111-1111-4111-8111-111111111111'
const OPERATION = '22222222-2222-4222-8222-222222222222'
const EMPLOYEE = '33333333-3333-4333-8333-333333333333'
const MACHINE = '44444444-4444-4444-8444-444444444444'

const consumption = (overrides = {}) => ({
  materialId: MATERIAL,
  quantity: '2,5',
  unitCode: 'm',
  reason: '',
  isRework: false,
  ...overrides,
})
const ctx = { allowedUnits: ['m', 'cm'] as readonly string[] | null }

describe('validateConsumptionDraft', () => {
  it('normaliza a quantidade (vírgula → ponto) e omite o motivo vazio', () => {
    expect(validateConsumptionDraft(consumption(), ctx)).toEqual({
      ok: true,
      request: { materialId: MATERIAL, quantity: '2.5', unitCode: 'm', isRework: false },
    })
  })

  it('envia o motivo aparado e o retrabalho', () => {
    expect(
      validateConsumptionDraft(consumption({ reason: '  Quebra ', isRework: true }), ctx),
    ).toEqual({
      ok: true,
      request: {
        materialId: MATERIAL,
        quantity: '2.5',
        unitCode: 'm',
        reason: 'Quebra',
        isRework: true,
      },
    })
  })

  it.each([
    ['', 'required'],
    ['0', 'zero'],
    ['-1', 'negative'],
    ['1,1234567', 'too_many_decimals'],
    ['1.234', 'ambiguous_dot'],
    ['abc', 'invalid'],
  ])('quantidade %j → %s', (quantity, error) => {
    const result = validateConsumptionDraft(consumption({ quantity }), ctx)
    expect(result).toEqual({ ok: false, errors: { quantity: error } })
  })

  it('aceita ponto com até 2 casas e 6 casas', () => {
    expect(validateConsumptionDraft(consumption({ quantity: '1.5' }), ctx).ok).toBe(true)
    expect(validateConsumptionDraft(consumption({ quantity: '0,000001' }), ctx).ok).toBe(true)
  })

  it('exige material e unidade, e recusa unidade fora da lista', () => {
    expect(validateConsumptionDraft(consumption({ materialId: '' }), ctx)).toEqual({
      ok: false,
      errors: { materialId: 'required' },
    })
    expect(validateConsumptionDraft(consumption({ unitCode: '' }), ctx)).toEqual({
      ok: false,
      errors: { unitCode: 'required' },
    })
    expect(validateConsumptionDraft(consumption({ unitCode: 'kg' }), ctx)).toEqual({
      ok: false,
      errors: { unitCode: 'not_allowed' },
    })
  })

  it('sem a lista de unidades carregada, o servidor decide', () => {
    expect(
      validateConsumptionDraft(consumption({ unitCode: 'kg' }), { allowedUnits: null }).ok,
    ).toBe(true)
  })

  it('motivo com 501 caracteres é recusado', () => {
    expect(validateConsumptionDraft(consumption({ reason: 'a'.repeat(501) }), ctx)).toEqual({
      ok: false,
      errors: { reason: 'too_long' },
    })
  })
})

describe('validateLossDraft', () => {
  const loss = (overrides = {}) => ({
    materialId: MATERIAL,
    quantity: '1',
    unitCode: 'm',
    reason: 'Rasgou',
    ...overrides,
  })

  it('exige o motivo', () => {
    expect(validateLossDraft(loss({ reason: '  ' }), ctx)).toEqual({
      ok: false,
      errors: { reason: 'required' },
    })
    expect(validateLossDraft(loss(), ctx)).toEqual({
      ok: true,
      request: { materialId: MATERIAL, quantity: '1', unitCode: 'm', reason: 'Rasgou' },
    })
  })

  it('valida quantidade e unidade como o consumo', () => {
    expect(validateLossDraft(loss({ quantity: '0' }), ctx)).toEqual({
      ok: false,
      errors: { quantity: 'zero' },
    })
    expect(validateLossDraft(loss({ unitCode: 'kg' }), ctx)).toEqual({
      ok: false,
      errors: { unitCode: 'not_allowed' },
    })
  })
})

describe('validateLaborDraft', () => {
  const labor = (overrides = {}) => ({
    operationId: OPERATION,
    employeeId: EMPLOYEE,
    hours: '1,5',
    workDate: '2026-12-22',
    isRework: false,
    ...overrides,
  })
  const laborCtx = { startedOperationIds: [OPERATION], maxWorkDate: '2026-12-23' }

  it('normaliza as horas', () => {
    expect(validateLaborDraft(labor(), laborCtx)).toEqual({
      ok: true,
      request: {
        operationId: OPERATION,
        employeeId: EMPLOYEE,
        hours: '1.5',
        workDate: '2026-12-22',
        isRework: false,
      },
    })
  })

  it('recusa operação pendente e sem escolha', () => {
    expect(validateLaborDraft(labor(), { ...laborCtx, startedOperationIds: [] })).toEqual({
      ok: false,
      errors: { operationId: 'not_started' },
    })
    expect(validateLaborDraft(labor({ operationId: '' }), laborCtx)).toEqual({
      ok: false,
      errors: { operationId: 'required' },
    })
  })

  it('exige colaborador e horas positivas', () => {
    expect(validateLaborDraft(labor({ employeeId: '' }), laborCtx)).toEqual({
      ok: false,
      errors: { employeeId: 'required' },
    })
    expect(validateLaborDraft(labor({ hours: '0' }), laborCtx)).toEqual({
      ok: false,
      errors: { hours: 'zero' },
    })
  })

  it('recusa data futura em UTC, vazia e inválida; aceita hoje', () => {
    expect(validateLaborDraft(labor({ workDate: '2026-12-24' }), laborCtx)).toEqual({
      ok: false,
      errors: { workDate: 'future' },
    })
    expect(validateLaborDraft(labor({ workDate: '' }), laborCtx)).toEqual({
      ok: false,
      errors: { workDate: 'required' },
    })
    expect(validateLaborDraft(labor({ workDate: '2026-02-30' }), laborCtx)).toEqual({
      ok: false,
      errors: { workDate: 'invalid' },
    })
    expect(validateLaborDraft(labor({ workDate: '2026-12-23' }), laborCtx).ok).toBe(true)
  })
})

describe('validateMachineDraft', () => {
  const machine = (overrides = {}) => ({
    operationId: OPERATION,
    machineId: MACHINE,
    hours: '2',
    workDate: '2026-12-22',
    isRework: true,
    ...overrides,
  })
  const machineCtx = {
    startedOperationIds: [OPERATION],
    maxWorkDate: '2026-12-23',
    machineIdsOfOperation: (id: string) => (id === OPERATION ? [MACHINE] : []),
  }

  it('aceita máquina do centro da operação', () => {
    expect(validateMachineDraft(machine(), machineCtx)).toEqual({
      ok: true,
      request: {
        operationId: OPERATION,
        machineId: MACHINE,
        hours: '2',
        workDate: '2026-12-22',
        isRework: true,
      },
    })
  })

  it('recusa máquina fora do centro e sem escolha', () => {
    expect(validateMachineDraft(machine({ machineId: 'outra' }), machineCtx)).toEqual({
      ok: false,
      errors: { machineId: 'not_in_work_center' },
    })
    expect(validateMachineDraft(machine({ machineId: '' }), machineCtx)).toEqual({
      ok: false,
      errors: { machineId: 'required' },
    })
  })

  it('recusa operação pendente e data futura', () => {
    expect(
      validateMachineDraft(machine({ workDate: '2027-01-01' }), {
        ...machineCtx,
        startedOperationIds: [],
      }),
    ).toEqual({
      ok: false,
      errors: { operationId: 'not_started', workDate: 'future' },
    })
  })
})

describe('validateScrapDraft', () => {
  const scrap = (overrides = {}) => ({
    quantity: '3',
    reason: 'Defeito',
    operationId: '',
    ...overrides,
  })

  it('omite a operação vazia e converte as peças', () => {
    expect(validateScrapDraft(scrap())).toEqual({
      ok: true,
      request: { quantity: 3, reason: 'Defeito' },
    })
    expect(validateScrapDraft(scrap({ operationId: OPERATION }))).toEqual({
      ok: true,
      request: { quantity: 3, reason: 'Defeito', operationId: OPERATION },
    })
  })

  it.each([
    ['', 'required'],
    ['0', 'out_of_range'],
    ['1000001', 'out_of_range'],
    ['2,5', 'invalid'],
    ['-1', 'invalid'],
    ['12345678', 'invalid'],
  ])('peças %j → %s', (quantity, error) => {
    expect(validateScrapDraft(scrap({ quantity }))).toEqual({
      ok: false,
      errors: { quantity: error },
    })
  })

  it('aceita 1.000.000 e exige o motivo', () => {
    expect(validateScrapDraft(scrap({ quantity: '1000000' })).ok).toBe(true)
    expect(validateScrapDraft(scrap({ reason: ' ' }))).toEqual({
      ok: false,
      errors: { reason: 'required' },
    })
  })
})

describe('validateOutputQuantity', () => {
  it('inteiro de 1 a 1.000.000', () => {
    expect(validateOutputQuantity('10')).toEqual({ ok: true, value: 10 })
    expect(validateOutputQuantity('0')).toEqual({ ok: false, error: 'out_of_range' })
    expect(validateOutputQuantity('1,5')).toEqual({ ok: false, error: 'invalid' })
    expect(validateOutputQuantity('')).toEqual({ ok: false, error: 'required' })
  })
})
