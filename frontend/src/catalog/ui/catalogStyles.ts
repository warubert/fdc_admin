/** Combinações de classes comuns às áreas do catálogo (categorias e produtos). */
import { buttonClass } from '../../shared/ui/styles'

/** Mensagens da área (carregamento, lista vazia, fim da lista e erros). */
export const CATALOG_MESSAGE_CLASS =
  'mt-6 flex flex-col items-start gap-3 text-sm text-ink-soft empty:m-0'

/** Região de status com aviso de sucesso; continua no DOM quando vazia. */
export const CATALOG_STATUS_CLASS =
  'mt-4 rounded-md bg-success-soft px-3.5 py-2.5 text-sm text-success-ink empty:m-0 empty:p-0'

export const TABLE_CLASS = 'w-full border-collapse bg-white text-sm'

/** Em telas pequenas o cabeçalho some e cada linha vira um cartão. */
export const TABLE_HEAD_CLASS = 'max-sm:sr-only'

export const TABLE_HEADER_CLASS =
  'border-b border-line px-3 py-2.5 text-left align-middle text-xs font-bold text-ink-soft wrap-anywhere'

/** Cabeçalho de uma palavra curta ("Custo", "Estado"): nunca quebra no meio da palavra. */
export const TABLE_HEADER_NOWRAP_CLASS =
  'border-b border-line px-3 py-2.5 text-left align-middle text-xs font-bold text-ink-soft whitespace-nowrap'

export const TABLE_ROW_CLASS = 'max-sm:block max-sm:border-b max-sm:border-line max-sm:py-2'

/** Em telas pequenas o rótulo da célula vem de `data-label`. */
export const TABLE_CELL_CLASS =
  'border-b border-line px-3 py-2.5 text-left align-middle wrap-anywhere max-sm:flex max-sm:gap-3 max-sm:border-b-0 max-sm:py-1 max-sm:before:flex-[0_0_96px] max-sm:before:text-xs max-sm:before:font-bold max-sm:before:text-ink-soft max-sm:before:content-[attr(data-label)]'

/** Célula estreita da miniatura da foto (produtos e materiais). */
export const TABLE_PHOTO_CELL_CLASS = `${TABLE_CELL_CLASS} w-16`

export const TABLE_MONO_CELL_CLASS = `${TABLE_CELL_CLASS} font-mono text-[13px]`

export const TABLE_ACTIONS_CELL_CLASS = `${TABLE_CELL_CLASS} whitespace-nowrap max-sm:flex-wrap max-sm:whitespace-normal`

export const TABLE_ACTION_BUTTON_CLASS = buttonClass({ variant: 'ghost', size: 'sm' })

export const PAGINATION_CLASS =
  'mt-4 flex flex-wrap items-center justify-end gap-2 max-sm:justify-between'

/** Link de texto dentro de mensagens da área (ex.: "Ir para a primeira página"). */
export const MESSAGE_LINK_CLASS = 'font-bold text-brand-ink underline'

/** Selo de estado (produto ou variante). */
export const STATUS_BADGE_CLASS =
  'inline-flex items-center rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-bold text-brand-ink'

/** Título de seção dentro de uma página (ex.: "Variantes"). */
export const SECTION_TITLE_CLASS = 'font-display text-lg font-bold'

/** Aviso que não é erro (ex.: material sem custo na ficha). */
export const NOTICE_CLASS = 'rounded-md bg-info-soft px-3.5 py-3 text-sm text-info-ink'

/** Lista de rótulo e valor (resumo de custos). */
export const SUMMARY_LIST_CLASS = 'grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm'

export const SUMMARY_LABEL_CLASS = 'text-ink-soft'

export const SUMMARY_VALUE_CLASS = 'font-bold tabular-nums'
