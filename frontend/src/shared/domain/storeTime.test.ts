import { describe, expect, it } from 'vitest'
import {
  formatStoreDateTime,
  STORE_TIME_ZONE,
  storeLocalToUnixSeconds,
  unixToStoreLocalInput,
  formatStoreUnix,
  storeDate,
} from './storeTime'

describe('storeTime', () => {
  it('usa o fuso da loja', () => {
    expect(STORE_TIME_ZONE).toBe('America/Sao_Paulo')
  })

  it('formata o instante no fuso da loja, independente do ambiente', () => {
    expect(formatStoreDateTime('2026-12-29T02:38:10.714748Z')).toBe('28/12/2026, 23:38')
    expect(formatStoreDateTime('sem data')).toBe('sem data')
  })

  it('converte o campo datetime-local (hora da loja) em segundos Unix', () => {
    const expected = Date.UTC(2026, 11, 29, 13, 0, 0) / 1000
    expect(storeLocalToUnixSeconds('2026-12-29T10:00', STORE_TIME_ZONE)).toBe(expected)
    expect(storeLocalToUnixSeconds('2026-12-29T10:00:45', STORE_TIME_ZONE)).toBe(expected + 45)
  })

  it.each(['', '2026-12-29', '2026-02-30T10:00', '2026-13-01T10:00', '2026-01-01T24:00', 'x'])(
    'texto inválido %j → null',
    (text) => {
      expect(storeLocalToUnixSeconds(text, STORE_TIME_ZONE)).toBeNull()
    },
  )

  it('faz o caminho inverso, com segundos', () => {
    const seconds = Date.UTC(2026, 11, 29, 13, 5, 9) / 1000
    const text = unixToStoreLocalInput(seconds, STORE_TIME_ZONE)
    expect(text).toBe('2026-12-29T10:05:09')
    expect(storeLocalToUnixSeconds(text, STORE_TIME_ZONE)).toBe(seconds)
  })
})

describe('formatStoreUnix', () => {
  it('formata segundos Unix no fuso informado, sem depender do TZ do ambiente', () => {
    // 2026-12-29T02:37:58Z
    expect(formatStoreUnix(1_798_511_878, 'America/Sao_Paulo')).toBe('28/12/2026, 23:37')
    expect(formatStoreUnix(1_798_511_878, 'America/Noronha')).toBe('29/12/2026, 00:37')
    expect(formatStoreUnix(1_798_511_878, 'America/Recife')).toBe('28/12/2026, 23:37')
    expect(formatStoreUnix(1_798_511_878, 'America/Manaus')).toBe('28/12/2026, 22:37')
  })
})

describe('storeDate', () => {
  it.each([
    ['2026-12-30T01:30:00Z', '2026-12-29'],
    ['2026-12-29T12:00:00Z', '2026-12-29'],
    ['2026-01-01T02:59:59Z', '2025-12-31'],
    ['2026-01-01T03:00:00Z', '2026-01-01'],
  ])('%s na loja é %s', (instant, expected) => {
    expect(storeDate(Date.parse(instant), STORE_TIME_ZONE)).toBe(expected)
  })
})
