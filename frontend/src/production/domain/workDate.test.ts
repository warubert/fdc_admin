import { describe, expect, it } from 'vitest'
import { defaultWorkDate, maxWorkDate } from './workDate'

describe('defaultWorkDate (hoje no fuso da loja)', () => {
  it('usa o dia civil de São Paulo, não o de UTC', () => {
    // 22/12 23:30 em São Paulo = 23/12 02:30 UTC
    expect(defaultWorkDate(new Date('2026-12-23T02:30:00Z'))).toBe('2026-12-22')
    expect(maxWorkDate(new Date('2026-12-23T02:30:00Z'))).toBe('2026-12-23')
  })

  it('coincidem durante o dia', () => {
    const noon = new Date('2026-12-23T15:00:00Z')
    expect(defaultWorkDate(noon)).toBe('2026-12-23')
    expect(maxWorkDate(noon)).toBe('2026-12-23')
  })

  it('virada do dia em UTC: ainda é o dia anterior em São Paulo', () => {
    expect(defaultWorkDate(new Date('2026-12-31T23:59:59Z'))).toBe('2026-12-31')
    expect(defaultWorkDate(new Date('2027-01-01T02:59:59Z'))).toBe('2026-12-31')
    expect(defaultWorkDate(new Date('2027-01-01T03:00:00Z'))).toBe('2027-01-01')
    expect(maxWorkDate(new Date('2027-01-01T00:00:00Z'))).toBe('2027-01-01')
  })
})
