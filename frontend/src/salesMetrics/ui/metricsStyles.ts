/** Classes das tabelas e do resumo dos indicadores; o que é comum vem do catálogo. */
export {
  CATALOG_MESSAGE_CLASS,
  MESSAGE_LINK_CLASS,
  NOTICE_CLASS,
  SECTION_TITLE_CLASS,
  SUMMARY_LABEL_CLASS,
  SUMMARY_VALUE_CLASS,
  TABLE_CLASS,
} from '../../catalog/ui/catalogStyles'

export const METRICS_SECTION_CLASS = 'mt-8 flex flex-col gap-3'

/** Uma coluna em telas pequenas. */
export const METRICS_SUMMARY_CLASS = 'grid gap-3 text-sm sm:grid-cols-3'

/** Proteção: se um valor muito longo não couber, rola a tabela, nunca a página. */
export const METRICS_TABLE_WRAPPER_CLASS = 'overflow-x-auto'

const HEADER_BASE = 'border-b border-line px-2 py-2.5 align-middle text-xs font-bold text-ink-soft'
export const HEADER_CLASS = `${HEADER_BASE} text-left`
export const NUMBER_HEADER_CLASS = `${HEADER_BASE} text-right`

const CELL_BASE = 'border-b border-line px-2 py-2.5 align-middle text-xs sm:text-sm'
export const TEXT_CELL_CLASS = `${CELL_BASE} text-left wrap-anywhere`
export const DATE_CELL_CLASS = `${CELL_BASE} text-left whitespace-nowrap`
export const NUMBER_CELL_CLASS = `${CELL_BASE} text-right whitespace-nowrap tabular-nums`

/** Coluna da barra: ocupa o que sobra e encolhe em telas pequenas. */
export const BAR_CELL_CLASS = `${CELL_BASE} w-full`
export const BAR_TRACK_CLASS = 'h-2 min-w-6 rounded-full bg-brand-soft'
export const BAR_CLASS = 'h-2 rounded-full bg-brand'
