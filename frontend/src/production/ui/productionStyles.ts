/** Combinações de classes de produção (ADR-024): só composição de estilos existentes. */
import {
  CATALOG_MESSAGE_CLASS,
  CATALOG_STATUS_CLASS,
  MESSAGE_LINK_CLASS,
  SECTION_TITLE_CLASS,
  STATUS_BADGE_CLASS,
  TABLE_ACTION_BUTTON_CLASS,
} from '../../catalog/ui/catalogStyles'

export const PRODUCTION_MESSAGE_CLASS = CATALOG_MESSAGE_CLASS
export const PRODUCTION_STATUS_CLASS = CATALOG_STATUS_CLASS
export const PRODUCTION_LINK_CLASS = MESSAGE_LINK_CLASS
/** Link de uma palavra numa célula de tabela: não quebra no meio da palavra. */
export const PRODUCTION_CELL_LINK_CLASS = `${MESSAGE_LINK_CLASS} whitespace-nowrap`
export const PRODUCTION_SECTION_TITLE_CLASS = SECTION_TITLE_CLASS
export const PRODUCTION_BADGE_CLASS = STATUS_BADGE_CLASS
export const PRODUCTION_ACTION_BUTTON_CLASS = TABLE_ACTION_BUTTON_CLASS

/** Bloco de resumo (dados da ordem). */
export const PRODUCTION_PANEL_CLASS =
  'mt-4 flex flex-col gap-2 rounded-md border border-line bg-white px-4 py-3 text-sm'

/** Nota de orientação. */
export const PRODUCTION_NOTE_CLASS = 'text-sm text-ink-soft'

/** Aviso (falta de material, falha secundária). */
export const PRODUCTION_WARNING_CLASS =
  'rounded-md bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink'

/** Barra de ações de uma seção. */
export const PRODUCTION_ACTIONS_CLASS = 'flex flex-wrap items-center gap-2'

/** Quantidades e minutos: sem quebra, em fonte tabular. */
export const PRODUCTION_NUMBER_CLASS = 'tabular-nums sm:whitespace-nowrap'

/** Lista de rótulo/valor (dados da ordem). */
export const PRODUCTION_LIST_CLASS = 'm-0 grid gap-x-6 gap-y-2 sm:grid-cols-2'

/** Navegação entre as páginas da ordem. */
export const PRODUCTION_NAV_CLASS = 'flex flex-wrap gap-2 border-b border-line pb-3'
