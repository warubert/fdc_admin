// Instantes no fuso da loja (research R4 da etapa 21). Sem React, Redux nem HTTP.

/** Fuso da loja: o contrato de identidade ainda não o expõe. */
export const STORE_TIME_ZONE = 'America/Sao_Paulo'

/** RFC 3339 → `"28/12/2026, 23:38"` no fuso da loja; texto que não é data volta como veio. */
export function formatStoreDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: STORE_TIME_ZONE,
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date)
}

const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/

/** Relógio de parede do fuso, como se fosse UTC (milissegundos). */
function wallClock(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(instant)
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value)
  return Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  )
}

const offsetAt = (instant: number, timeZone: string) =>
  wallClock(instant, timeZone) - Math.floor(instant / 1000) * 1000

/** Valor de `datetime-local` (hora da loja) → segundos Unix; texto inválido → `null`. */
export function storeLocalToUnixSeconds(text: string, timeZone: string): number | null {
  const match = LOCAL.exec(text)
  if (!match) return null
  const [year, month, day, hour, minute, second] = match.slice(1).map((part) => Number(part ?? 0))
  const wall = Date.UTC(year, month - 1, day, hour, minute, second)
  // `Date.UTC` normaliza datas impossíveis (30/02): só vale o que volta igual.
  const check = new Date(wall).toISOString().slice(0, 16)
  if (check !== text.slice(0, 16) || second > 59) return null
  const guess = wall - offsetAt(wall, timeZone)
  return (wall - offsetAt(guess, timeZone)) / 1000
}

/** Segundos Unix → valor de `datetime-local` na hora da loja, com segundos. */
export function unixToStoreLocalInput(seconds: number, timeZone: string): string {
  return new Date(wallClock(seconds * 1000, timeZone)).toISOString().slice(0, 19)
}

/** Segundos Unix → `"28/12/2026, 23:38"` no fuso informado. */
export function formatStoreUnix(seconds: number, timeZone: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone,
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(seconds * 1000)
}

/** Data civil `AAAA-MM-DD` do instante no fuso informado. */
export function storeDate(instantMs: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instantMs)
}
