import type { MovementType } from './stock'

/** Fuso da loja (decisoes-autonomas.md D4): o contrato de identidade ainda não o expõe. */
export const STORE_TIME_ZONE = 'America/Sao_Paulo'

const REASON_LABELS: Record<string, string> = {
  opening_stock: 'Estoque inicial',
  inventory_count: 'Contagem de inventário',
  damage: 'Avaria',
  loss: 'Perda',
  internal_use: 'Uso interno',
  return: 'Devolução',
  other: 'Outro',
  production_output: 'Entrada da produção',
  production_output_reversal: 'Estorno de entrada da produção',
}

const TYPE_LABELS: Record<MovementType, string> = {
  inbound: 'Entrada',
  outbound: 'Saída',
  adjustment: 'Ajuste',
}

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  timeZone: STORE_TIME_ZONE,
  dateStyle: 'short',
  timeStyle: 'short',
})

/** Milhares com ponto, só por manipulação de texto. */
const group = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')

/** `1234` → `"1.234 un."`. */
export function formatQuantity(quantity: number): string {
  const sign = quantity < 0 ? '-' : ''
  return `${sign}${group(String(Math.abs(quantity)))} un.`
}

/** `10` → `"+10"`, `-3` → `"−3"` (sinal de menos U+2212). */
export function formatDelta(delta: number): string {
  return `${delta < 0 ? '−' : '+'}${group(String(Math.abs(delta)))}`
}

export const movementTypeLabel = (type: MovementType): string => TYPE_LABELS[type]

export const reasonLabel = (reason: string): string => REASON_LABELS[reason] ?? 'Outro motivo'

/** Instante UTC da API → data e hora no fuso da loja. */
export function formatOccurredAt(iso: string): string {
  return dateFormatter.format(new Date(iso))
}
