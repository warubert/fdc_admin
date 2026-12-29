import { describe, expect, it } from 'vitest'
import { findOverlaps, validateShippingDraft, type ShippingDraft } from './shippingSettings'

const range = (key: string, start: string, end: string) => ({
  key,
  name: key.toUpperCase(),
  start,
  end,
})

const overlaps = (...ranges: ReturnType<typeof range>[]) => Object.fromEntries(findOverlaps(ranges))

describe('findOverlaps (faixas fechadas)', () => {
  it('faixas adjacentes não se sobrepõem', () => {
    expect(
      overlaps(range('a', '01000000', '01999999'), range('b', '02000000', '02999999')),
    ).toEqual({})
  })

  it.each([
    ['parcial', range('b', '01500000', '02500000')],
    ['contida', range('b', '01200000', '01300000')],
    ['idêntica', range('b', '01000000', '01999999')],
    ['CEP de borda no fim', range('b', '01999999', '02999999')],
    ['CEP de borda no início', range('b', '00000000', '01000000')],
  ])('sobreposição %s', (_, other) => {
    expect(overlaps(range('a', '01000000', '01999999'), other)).toEqual({ a: ['B'], b: ['A'] })
  })

  it('uma faixa larga cita todas as que cobre', () => {
    const result = findOverlaps([
      range('b', '02000000', '02999999'),
      range('larga', '01000000', '09999999'),
      range('c', '04000000', '04999999'),
      range('d', '06000000', '06999999'),
    ])
    expect([...(result.get('larga') ?? [])].sort()).toEqual(['B', 'C', 'D'])
    expect(result.get('b')).toEqual(['LARGA'])
    expect(result.get('c')).toEqual(['LARGA'])
    expect(result.get('d')).toEqual(['LARGA'])
  })
})

const draft = (...ranges: [string, string, string][]): ShippingDraft => ({
  preparationDays: '0',
  regions: ranges.map(([name, start, end], index) => ({
    key: `r${index}`,
    name,
    postalCodeStart: start,
    postalCodeEnd: end,
    methods: [
      {
        key: `m${index}`,
        name: 'Padrão',
        fee: '1',
        freeShippingMinSubtotal: '',
        transitMinDays: '1',
        transitMaxDays: '1',
      },
    ],
  })),
})

describe('sobreposição na validação', () => {
  it('cita os nomes das outras regiões nas duas', () => {
    const errors = validateShippingDraft(
      draft(['Capital', '01000-000', '01999-999'], ['Interior', '01999999', '13999999']),
    )
    expect(errors.byRegion.r0).toEqual({ range: 'overlap', withRegions: ['Interior'] })
    expect(errors.byRegion.r1).toEqual({ range: 'overlap', withRegions: ['Capital'] })
  })

  it('região sem nome é citada pela posição', () => {
    const errors = validateShippingDraft(
      draft(['Capital', '01000-000', '01999-999'], ['', '01000-000', '01000-000']),
    )
    expect(errors.byRegion.r0?.withRegions).toEqual(['Região 2'])
  })

  it('faixas inválidas ou invertidas são ignoradas', () => {
    const errors = validateShippingDraft(
      draft(
        ['Capital', '01000-000', '01999-999'],
        ['Curta', '0100', '01999-999'],
        ['Invertida', '01999-999', '01000-000'],
      ),
    )
    expect(errors.byRegion.r0).toBeUndefined()
    expect(errors.byRegion.r2).toEqual({ range: 'inverted' })
  })
})
