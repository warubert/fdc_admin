import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatIsoDateTime, formatUnixDateTime } from './dateTime'

beforeEach(() => vi.stubEnv('TZ', 'America/Sao_Paulo'))
afterEach(() => vi.unstubAllEnvs())

describe('formatUnixDateTime', () => {
  it('mostra os segundos Unix no fuso local', () => {
    expect(formatUnixDateTime(1_798_511_878)).toBe('28/12/2026, 23:37')
  })

  it('acompanha o fuso do ambiente', () => {
    vi.stubEnv('TZ', 'UTC')
    expect(formatUnixDateTime(1_798_511_878)).toBe('29/12/2026, 02:37')
  })
})

describe('formatIsoDateTime', () => {
  it('mostra o instante RFC 3339 no fuso local', () => {
    expect(formatIsoDateTime('2026-12-29T02:37:57Z')).toBe('28/12/2026, 23:37')
  })

  it('texto inválido volta como veio', () => {
    expect(formatIsoDateTime('ontem')).toBe('ontem')
  })
})
