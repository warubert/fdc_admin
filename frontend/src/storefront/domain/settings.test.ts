import { describe, expect, it } from 'vitest'
import { BRAZIL_TIME_ZONES, timeZoneLabel, timeZoneOptions } from './settings'

describe('fusos da loja', () => {
  it('lista os 16 fusos brasileiros com rótulos', () => {
    expect(BRAZIL_TIME_ZONES.map((zone) => zone.id)).toEqual(
      [
        'Noronha',
        'Belem',
        'Fortaleza',
        'Recife',
        'Araguaina',
        'Maceio',
        'Bahia',
        'Sao_Paulo',
        'Campo_Grande',
        'Cuiaba',
        'Santarem',
        'Porto_Velho',
        'Boa_Vista',
        'Manaus',
        'Eirunepe',
        'Rio_Branco',
      ].map((city) => `America/${city}`),
    )
    expect(timeZoneLabel('America/Sao_Paulo')).toBe('Brasília (America/Sao_Paulo)')
    expect(BRAZIL_TIME_ZONES.every((zone) => zone.label.includes(zone.id))).toBe(true)
  })

  it('mantém um fuso do servidor fora da lista', () => {
    expect(timeZoneOptions('America/Recife')).toEqual(BRAZIL_TIME_ZONES)
    expect(timeZoneOptions('Europe/Lisbon').at(-1)).toEqual({
      id: 'Europe/Lisbon',
      label: 'Europe/Lisbon',
    })
  })
})
