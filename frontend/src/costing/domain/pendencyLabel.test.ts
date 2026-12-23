import { describe, expect, it } from 'vitest'
import type { ReferenceDisplay } from '../../engineering/domain/specificationFormat'
import type { Pendency } from './variantCost'
import { pendencyLabel, type PendencyLookup } from './pendencyLabel'

const MATERIAL = '55555555-5555-4555-8555-555555555555'
const CENTER = '66666666-6666-4666-8666-666666666666'
const MACHINE = '77777777-7777-4777-8777-777777777777'

const lookup = (overrides: Partial<PendencyLookup> = {}): PendencyLookup => ({
  materials: new Map<string, ReferenceDisplay>([[MATERIAL, { text: 'Tecido', active: true }]]),
  workCenters: new Map<string, ReferenceDisplay>([
    [CENTER, { text: 'COST — Costura', active: true }],
  ]),
  machines: new Map<string, ReferenceDisplay>([
    [MACHINE, { text: 'M-01 — Overlock', active: true }],
  ]),
  ...overrides,
})

const pendency = (overrides: Partial<Pendency>): Pendency => ({
  kind: 'material_without_cost',
  materialId: null,
  workCenterId: null,
  machineId: null,
  ...overrides,
})

describe('pendencyLabel', () => {
  it('material sem custo médio usa o nome do índice', () => {
    expect(pendencyLabel(pendency({ materialId: MATERIAL }), lookup())).toBe(
      'Material Tecido sem custo médio',
    )
  })

  it('centro sem taxa de mão de obra usa código e nome', () => {
    expect(
      pendencyLabel(pendency({ kind: 'labor_rate_missing', workCenterId: CENTER }), lookup()),
    ).toBe('Centro COST — Costura sem taxa de mão de obra vigente')
  })

  it('máquina sem taxa vigente usa código e nome', () => {
    expect(
      pendencyLabel(
        pendency({ kind: 'machine_rate_missing', machineId: MACHINE, workCenterId: CENTER }),
        lookup(),
      ),
    ).toBe('Máquina M-01 — Overlock sem taxa vigente')
  })

  it('loja sem taxa de overhead não depende de referência', () => {
    expect(pendencyLabel(pendency({ kind: 'overhead_rate_missing' }), lookup())).toBe(
      'Loja sem taxa de overhead vigente',
    )
  })

  it('sem o nome disponível mostra o id abreviado', () => {
    const empty = lookup({ materials: new Map(), workCenters: new Map(), machines: new Map() })
    expect(pendencyLabel(pendency({ materialId: MATERIAL }), empty)).toBe(
      'Material 55555555 (não carregado) sem custo médio',
    )
    expect(
      pendencyLabel(pendency({ kind: 'labor_rate_missing', workCenterId: CENTER }), empty),
    ).toBe('Centro 66666666 (não carregado) sem taxa de mão de obra vigente')
    expect(
      pendencyLabel(pendency({ kind: 'machine_rate_missing', machineId: MACHINE }), empty),
    ).toBe('Máquina 77777777 (não carregado) sem taxa vigente')
  })
})
