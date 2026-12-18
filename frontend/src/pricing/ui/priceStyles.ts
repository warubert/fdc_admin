/** Combinações de classes do preço (ADR-024); reaproveita as da tabela do catálogo. */
import { TABLE_ACTION_BUTTON_CLASS, TABLE_CELL_CLASS } from '../../catalog/ui/catalogStyles'

/** Célula "Preço" da tabela de variantes. */
export const PRICE_CELL_CLASS = TABLE_CELL_CLASS

/** Aviso de falha da consulta com a nova tentativa ao lado. */
export const PRICE_FAILED_CLASS = 'flex flex-wrap items-center gap-2 text-danger-ink'

export const PRICE_RETRY_BUTTON_CLASS = TABLE_ACTION_BUTTON_CLASS

/** Confirmação de preço zero dentro do diálogo. */
export const PRICE_CONFIRM_CLASS =
  'rounded-md bg-brand-soft px-3.5 py-3 text-sm font-bold text-brand-ink'
