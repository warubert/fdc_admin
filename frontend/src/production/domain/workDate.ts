// Data de trabalho dos apontamentos de tempo (data-model.md `LaborRequest.workDate`): o padrão é
// hoje no fuso da loja; o máximo aceito pela API é hoje em UTC.
import { STORE_TIME_ZONE } from '../../inventory/domain/stockFormat'

const storeDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: STORE_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Hoje no fuso da loja, `AAAA-MM-DD`. */
export function defaultWorkDate(now: Date = new Date()): string {
  const part = (type: string) =>
    storeDay.formatToParts(now).find((p) => p.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

/** Hoje em UTC, `AAAA-MM-DD`: a data de trabalho não pode passar disso. */
export const maxWorkDate = (now: Date = new Date()): string => now.toISOString().slice(0, 10)
