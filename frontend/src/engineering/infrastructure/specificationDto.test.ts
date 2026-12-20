import { describe, expect, it } from 'vitest'
import { toCurrent, toVersion, toVersionList, toVersionSummary } from './specificationDto'

const VARIANT = '11111111-1111-4111-8111-111111111111'
const ID = '22222222-2222-4222-8222-222222222222'
const USER = '33333333-3333-4333-8333-333333333333'
const MATERIAL = '44444444-4444-4444-8444-444444444444'
const CENTER = '55555555-5555-4555-8555-555555555555'

const summaryDto = {
  id: ID,
  variant_id: VARIANT,
  version_number: 2,
  status: 'approved',
  revision: 3,
  origin: 'revision',
  source_version_id: ID,
  notes: 'Obs',
  created_by: USER,
  created_at: '2026-12-01T10:00:00Z',
  approved_by: USER,
  approved_at: '2026-12-02T10:00:00Z',
  obsoleted_by: null,
  obsoleted_at: null,
}
const itemDto = {
  position: 1,
  material_id: MATERIAL,
  kind: 'direct_material',
  quantity: '1.500000',
  unit: 'cm',
  base_unit: 'm',
  base_quantity: '0.015',
  planned_loss_percent: '5.0000',
  gross_base_quantity: '0.01575',
}
const operationDto = {
  sequence: 10,
  name: 'Corte',
  work_center_id: CENTER,
  machine_id: null,
  setup_minutes: '5',
  run_minutes_per_unit: '1.5',
}
const versionDto = { ...summaryDto, items: [itemDto], operations: [operationDto] }

const summaryValue = {
  id: ID,
  variantId: VARIANT,
  versionNumber: 2,
  status: 'approved',
  revision: 3,
  origin: 'revision',
  sourceVersionId: ID,
  notes: 'Obs',
  createdAt: '2026-12-01T10:00:00Z',
  approvedAt: '2026-12-02T10:00:00Z',
  obsoletedAt: null,
}

describe('toVersionSummary', () => {
  it('converte e descarta os autores', () => {
    const value = toVersionSummary(summaryDto, VARIANT)
    expect(value).toEqual(summaryValue)
    expect(JSON.stringify(value)).not.toContain(USER)
  })

  it('aceita nulos opcionais', () => {
    const value = toVersionSummary(
      {
        ...summaryDto,
        origin: 'empty',
        source_version_id: null,
        notes: null,
        approved_by: null,
        approved_at: null,
        status: 'draft',
      },
      VARIANT,
    )
    expect(value).toMatchObject({
      sourceVersionId: null,
      notes: null,
      approvedAt: null,
      obsoletedAt: null,
    })
  })

  it('sem variante esperada, aceita qualquer variant_id', () => {
    expect(toVersionSummary(summaryDto)).toEqual(summaryValue)
  })

  it.each([
    ['estado desconhecido', { status: 'x' }],
    ['origem desconhecida', { origin: 'x' }],
    ['versão menor que 1', { version_number: 0 }],
    ['versão fracionária', { version_number: 1.5 }],
    ['revision menor que 1', { revision: 0 }],
    ['instante inválido', { created_at: 'ontem' }],
    ['instante de aprovação inválido', { approved_at: 'x' }],
    ['variante diferente', { variant_id: ID }],
    ['id ausente', { id: undefined }],
    ['autor ausente', { created_by: undefined }],
    ['notes que não é texto', { notes: 3 }],
  ])('recusa %s', (_, change) => {
    expect(toVersionSummary({ ...summaryDto, ...change }, VARIANT)).toBeNull()
  })

  it('recusa valores que não são objeto', () => {
    expect(toVersionSummary(null, VARIANT)).toBeNull()
    expect(toVersionSummary('x', VARIANT)).toBeNull()
  })
})

describe('toVersion', () => {
  it('converte itens e operações', () => {
    const value = toVersion(versionDto, VARIANT)
    expect(value?.items).toEqual([
      {
        position: 1,
        materialId: MATERIAL,
        kind: 'direct_material',
        quantity: '1.500000',
        unit: 'cm',
        baseUnit: 'm',
        baseQuantity: '0.015',
        plannedLossPercent: '5.0000',
        grossBaseQuantity: '0.01575',
      },
    ])
    expect(value?.operations).toEqual([
      {
        sequence: 10,
        name: 'Corte',
        workCenterId: CENTER,
        machineId: null,
        setupMinutes: '5',
        runMinutesPerUnit: '1.5',
      },
    ])
    expect(value).toMatchObject(summaryValue)
  })

  it('aceita máquina informada', () => {
    const value = toVersion(
      { ...versionDto, operations: [{ ...operationDto, machine_id: CENTER }] },
      VARIANT,
    )
    expect(value?.operations[0].machineId).toBe(CENTER)
  })

  it.each([
    ['tipo desconhecido', { kind: 'x' }],
    ['unidade desconhecida', { unit: 'lb' }],
    ['unidade-base desconhecida', { base_unit: 'lb' }],
    ['quantidade inválida', { quantity: 'abc' }],
    ['quantidade com sinal', { quantity: '-1' }],
    ['perda com vírgula', { planned_loss_percent: '1,5' }],
    ['base inválida', { base_quantity: '' }],
    ['necessidade bruta inválida', { gross_base_quantity: 1 }],
    ['posição menor que 1', { position: 0 }],
    ['material ausente', { material_id: undefined }],
  ])('recusa item com %s', (_, change) => {
    expect(toVersion({ ...versionDto, items: [{ ...itemDto, ...change }] }, VARIANT)).toBeNull()
  })

  it.each([
    ['sequência 0', { sequence: 0 }],
    ['sequência 10000', { sequence: 10000 }],
    ['sequência fracionária', { sequence: 1.5 }],
    ['tempo inválido', { setup_minutes: 'x' }],
    ['tempo com sinal', { run_minutes_per_unit: '-1' }],
    ['nome ausente', { name: undefined }],
    ['máquina que não é texto', { machine_id: 1 }],
  ])('recusa operação com %s', (_, change) => {
    expect(
      toVersion({ ...versionDto, operations: [{ ...operationDto, ...change }] }, VARIANT),
    ).toBeNull()
  })

  it('recusa itens ou operações fora do formato', () => {
    expect(toVersion({ ...versionDto, items: 'x' }, VARIANT)).toBeNull()
    expect(toVersion({ ...versionDto, operations: undefined }, VARIANT)).toBeNull()
  })

  it('recusa variante diferente da esperada', () => {
    expect(toVersion(versionDto, ID)).toBeNull()
  })
})

describe('toVersionList e toCurrent', () => {
  it('lista inválida se qualquer item for inválido', () => {
    expect(toVersionList([summaryDto], VARIANT)).toEqual([summaryValue])
    expect(toVersionList([summaryDto, { ...summaryDto, status: 'x' }], VARIANT)).toBeNull()
    expect(toVersionList({}, VARIANT)).toBeNull()
  })

  it('vigente nula e vigente com versão', () => {
    expect(toCurrent({ version: null }, VARIANT)).toEqual({ version: null })
    expect(toCurrent({ version: versionDto }, VARIANT)?.version?.id).toBe(ID)
  })

  it('vigente inválida ou fora do formato', () => {
    expect(toCurrent({ version: { ...versionDto, status: 'x' } }, VARIANT)).toBeNull()
    expect(toCurrent({}, VARIANT)).toBeNull()
    expect(toCurrent(null, VARIANT)).toBeNull()
    expect(toCurrent({ version: versionDto }, ID)).toBeNull()
  })
})
