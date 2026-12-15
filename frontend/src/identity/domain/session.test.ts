import { describe, expect, it } from 'vitest'
import {
  isRenewalDue,
  isSessionExpired,
  MAX_TIMER_DELAY_MS,
  nextExpiryDelay,
  nextRenewalDelay,
  RENEWAL_MARGIN_MS,
} from './session'

const HOUR = 60 * 60 * 1000

describe('isSessionExpired', () => {
  it('expira no instante de expiresAt', () => {
    expect(isSessionExpired(1000, 999_999)).toBe(false)
    expect(isSessionExpired(1000, 1_000_000)).toBe(true)
    expect(isSessionExpired(1000, 1_000_001)).toBe(true)
  })
})

describe('nextExpiryDelay', () => {
  it('retorna o tempo restante', () => {
    expect(nextExpiryDelay(1000, 990_000)).toBe(10_000)
  })

  it('limita o atraso a 24 h', () => {
    expect(MAX_TIMER_DELAY_MS).toBe(24 * HOUR)
    const thirtyDays = (30 * 24 * HOUR) / 1000
    expect(nextExpiryDelay(thirtyDays, 0)).toBe(24 * HOUR)
  })

  it('retorna 0 quando já venceu', () => {
    expect(nextExpiryDelay(1000, 1_000_000)).toBe(0)
    expect(nextExpiryDelay(1000, 2_000_000)).toBe(0)
  })
})

describe('renovação antecipada', () => {
  it('fica devida a partir de um minuto antes da expiração do token', () => {
    expect(RENEWAL_MARGIN_MS).toBe(60_000)
    expect(isRenewalDue(1000, 939_999)).toBe(false)
    expect(isRenewalDue(1000, 940_000)).toBe(true)
    expect(isRenewalDue(1000, 2_000_000)).toBe(true)
  })

  it('agenda a renovação para um minuto antes, limitada a 24 h e nunca negativa', () => {
    expect(nextRenewalDelay(1000, 900_000)).toBe(40_000)
    expect(nextRenewalDelay(1000, 950_000)).toBe(0)
    expect(nextRenewalDelay((30 * 24 * HOUR) / 1000, 0)).toBe(24 * HOUR)
  })
})
