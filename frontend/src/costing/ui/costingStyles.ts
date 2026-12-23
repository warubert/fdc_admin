/** Combinações de classes do custeio (ADR-024): só composição de estilos existentes. */
import {
  CATALOG_MESSAGE_CLASS,
  CATALOG_STATUS_CLASS,
  MESSAGE_LINK_CLASS,
  SECTION_TITLE_CLASS,
  STATUS_BADGE_CLASS,
  TABLE_ACTION_BUTTON_CLASS,
} from '../../catalog/ui/catalogStyles'

export const COSTING_MESSAGE_CLASS = CATALOG_MESSAGE_CLASS
export const COSTING_STATUS_CLASS = CATALOG_STATUS_CLASS
export const COSTING_LINK_CLASS = MESSAGE_LINK_CLASS
/** Link de uma palavra numa célula de tabela: não quebra no meio da palavra. */
export const COSTING_CELL_LINK_CLASS = `${MESSAGE_LINK_CLASS} whitespace-nowrap`
export const COSTING_SECTION_TITLE_CLASS = SECTION_TITLE_CLASS
export const COSTING_BADGE_CLASS = STATUS_BADGE_CLASS
export const COSTING_ACTION_BUTTON_CLASS = TABLE_ACTION_BUTTON_CLASS

/** Bloco de resumo (custo estimado, padrão vigente, preço e margem). */
export const COSTING_PANEL_CLASS =
  'mt-4 flex flex-col gap-2 rounded-md border border-line bg-white px-4 py-3 text-sm'

/** Nota de orientação. */
export const COSTING_NOTE_CLASS = 'text-sm text-ink-soft'

/** Aviso (ficha não vigente, resumo truncado, falha secundária). */
export const COSTING_WARNING_CLASS =
  'rounded-md bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink'

/** Barra de ações de uma seção. */
export const COSTING_ACTIONS_CLASS = 'flex flex-wrap items-center gap-2'

/** Valores monetários e quantidades: sem quebra, em fonte tabular. */
export const COSTING_NUMBER_CLASS = 'tabular-nums sm:whitespace-nowrap'

/** Total de um bloco de custo (destaque). */
export const COSTING_TOTAL_CLASS = 'text-base font-bold tabular-nums'

/** Lista de rótulo/valor (totais, taxas aplicadas). */
export const COSTING_LIST_CLASS = 'm-0 flex flex-col gap-1'
