import { describe, expect, it } from 'vitest'
import {
  formatStoreDateTime,
  STORE_TIME_ZONE,
  storeLocalToUnixSeconds,
  unixToStoreLocalInput,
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
