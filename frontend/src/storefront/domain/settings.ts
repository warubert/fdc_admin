// Configurações públicas da vitrine (ADR-028). Sem dependência de React, Next, Redux ou HTTP.
export interface StorefrontSettings {
  readonly publicSlug: string
  readonly isOpen: boolean
  readonly currency: 'BRL'
  readonly timezone: string
  readonly updatedAt: number | null
}

export interface SettingsInput {
  readonly isOpen: boolean
  readonly timezone: string
}

export interface TimeZoneOption {
  readonly id: string
  readonly label: string
}

/** Fusos IANA do Brasil (research R12); o servidor é a autoridade. */
export const BRAZIL_TIME_ZONES: readonly TimeZoneOption[] = [
  ['America/Noronha', 'Fernando de Noronha'],
  ['America/Belem', 'Belém'],
  ['America/Fortaleza', 'Fortaleza'],
  ['America/Recife', 'Recife'],
  ['America/Araguaina', 'Araguaína'],
  ['America/Maceio', 'Maceió'],
  ['America/Bahia', 'Salvador'],
  ['America/Sao_Paulo', 'Brasília'],
  ['America/Campo_Grande', 'Campo Grande'],
  ['America/Cuiaba', 'Cuiabá'],
  ['America/Santarem', 'Santarém'],
  ['America/Porto_Velho', 'Porto Velho'],
  ['America/Boa_Vista', 'Boa Vista'],
  ['America/Manaus', 'Manaus'],
  ['America/Eirunepe', 'Eirunepé'],
  ['America/Rio_Branco', 'Rio Branco'],
].map(([id, city]) => ({ id, label: `${city} (${id})` }))

export const timeZoneLabel = (id: string): string =>
  BRAZIL_TIME_ZONES.find((zone) => zone.id === id)?.label ?? id

/** Um fuso vindo do servidor fora da lista é mantido nas opções. */
export function timeZoneOptions(current: string): readonly TimeZoneOption[] {
  return BRAZIL_TIME_ZONES.some((zone) => zone.id === current)
    ? BRAZIL_TIME_ZONES
    : [...BRAZIL_TIME_ZONES, { id: current, label: current }]
}
