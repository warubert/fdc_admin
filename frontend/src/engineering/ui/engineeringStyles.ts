/** Combinações de classes da ficha técnica (ADR-024): só composição de estilos existentes. */
import {
  CATALOG_MESSAGE_CLASS,
  CATALOG_STATUS_CLASS,
  MESSAGE_LINK_CLASS,
  SECTION_TITLE_CLASS,
  STATUS_BADGE_CLASS,
  TABLE_ACTION_BUTTON_CLASS,
} from '../../catalog/ui/catalogStyles'

export const ENGINEERING_MESSAGE_CLASS = CATALOG_MESSAGE_CLASS
export const ENGINEERING_STATUS_CLASS = CATALOG_STATUS_CLASS
export const ENGINEERING_LINK_CLASS = MESSAGE_LINK_CLASS
export const ENGINEERING_SECTION_TITLE_CLASS = SECTION_TITLE_CLASS
export const ENGINEERING_BADGE_CLASS = STATUS_BADGE_CLASS
export const ENGINEERING_ACTION_BUTTON_CLASS = TABLE_ACTION_BUTTON_CLASS

/** Bloco de resumo (versão vigente, nota de imutabilidade). */
export const ENGINEERING_PANEL_CLASS =
  'mt-4 flex flex-col gap-2 rounded-md border border-line bg-white px-4 py-3 text-sm'

/** Nota de orientação (ação ausente, imutabilidade). */
export const ENGINEERING_NOTE_CLASS = 'text-sm text-ink-soft'

/** Aviso de índice truncado ou de falha de carregamento secundária. */
export const ENGINEERING_WARNING_CLASS =
  'rounded-md bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink'

/** Barra de ações de uma seção. */
export const ENGINEERING_ACTIONS_CLASS = 'flex flex-wrap items-center gap-2'

/** Quantidades e minutos: alinhados à direita, sem quebra, em fonte tabular. */
export const ENGINEERING_NUMBER_CLASS = 'whitespace-nowrap tabular-nums'
