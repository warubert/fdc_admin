import { describe, expect, it } from 'vitest'
import { overheadRate } from '../application/testing/costingFixtures'
import { canCancel, derivedEnd, overheadRateState } from './overheadRate'

const TODAY = '2026-12-19'

describe('overheadRateState (R10)', () => {
  it('cancelada pelo status da API', () => {
    const rate = overheadRate({ status: 'cancelled', effectiveFrom: '2026-12-25' })
    expect(overheadRateState(rate, null, TODAY)).toBe('cancelled')
  })

  it('vigente quando o id é o da taxa vigente', () => {
    const rate = overheadRate({ id: 'a', effectiveFrom: '2026-01-01' })
    expect(overheadRateState(rate, 'a', TODAY)).toBe('current')
  })

  it('futura: ativa com início depois de hoje (data do servidor)', () => {
    const rate = overheadRate({ id: 'b', effectiveFrom: '2026-12-20' })
    expect(overheadRateState(rate, 'a', TODAY)).toBe('future')
  })

  it('encerrada: ativa, anterior à vigente', () => {
    const rate = overheadRate({ id: 'c', effectiveFrom: '2026-01-01' })
    expect(overheadRateState(rate, 'a', TODAY)).toBe('ended')
  })

  it('início hoje sem ser a vigente não é futura', () => {
    const rate = overheadRate({ id: 'd', effectiveFrom: TODAY })
    expect(overheadRateState(rate, 'a', TODAY)).toBe('ended')
  })

  it('sem taxa vigente, a ativa passada é encerrada', () => {
    const rate = overheadRate({ effectiveFrom: '2026-01-01' })
    expect(overheadRateState(rate, null, TODAY)).toBe('ended')
  })
})

describe('derivedEnd', () => {
  const rates = [
    overheadRate({ id: '1', effectiveFrom: '2026-01-01' }),
    overheadRate({ id: '2', effectiveFrom: '2026-03-01', status: 'cancelled' }),
    overheadRate({ id: '3', effectiveFrom: '2026-06-01' }),
  ]

  it('é o início da próxima taxa ativa, pulando as canceladas', () => {
    expect(derivedEnd(rates, 0, false)).toBe('2026-06-01')
  })

  it('a última ativa sem próxima página não tem fim', () => {
    expect(derivedEnd(rates, 2, false)).toBe('open')
  })

  it('a última ativa com próxima página tem fim desconhecido', () => {
    expect(derivedEnd(rates, 2, true)).toBe('unknown')
  })

  it('taxa cancelada não tem fim', () => {
    expect(derivedEnd(rates, 1, false)).toBe('unknown')
  })

  it('sucessora na mesma página vale mesmo com próxima página', () => {
    expect(derivedEnd(rates, 0, true)).toBe('2026-06-01')
  })
})

describe('canCancel', () => {
  it('ativa e futura', () => {
    expect(canCancel(overheadRate({ effectiveFrom: '2026-12-20' }), TODAY)).toBe(true)
  })

  it('não cancela a que começa hoje nem a passada', () => {
    expect(canCancel(overheadRate({ effectiveFrom: TODAY }), TODAY)).toBe(false)
    expect(canCancel(overheadRate({ effectiveFrom: '2026-01-01' }), TODAY)).toBe(false)
  })

  it('não cancela a já cancelada', () => {
    expect(
      canCancel(overheadRate({ effectiveFrom: '2026-12-20', status: 'cancelled' }), TODAY),
    ).toBe(false)
  })
})
