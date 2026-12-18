/** Combinações de classes do estoque (ADR-024); reaproveita as da tabela do catálogo. */
import { TABLE_ACTION_BUTTON_CLASS, TABLE_CELL_CLASS } from '../../catalog/ui/catalogStyles'

/** Célula "Estoque" da tabela de variantes. */
export const STOCK_CELL_CLASS = TABLE_CELL_CLASS

/** Saldo com o link ao lado. */
export const STOCK_ROW_CLASS = 'flex flex-wrap items-center gap-2'

/** Aviso de falha da consulta com a nova tentativa ao lado. */
export const STOCK_FAILED_CLASS = 'flex flex-wrap items-center gap-2 text-danger-ink'

export const STOCK_RETRY_BUTTON_CLASS = TABLE_ACTION_BUTTON_CLASS

/** Quantidade do movimento: alinhada à direita e sem quebra, em fonte tabular. */
export const MOVEMENT_DELTA_CLASS = 'whitespace-nowrap tabular-nums sm:text-right'

/** Aviso de saldo previsto negativo no diálogo (orientação, não bloqueia). */
export const STOCK_WARNING_CLASS = 'font-bold text-danger-ink'
