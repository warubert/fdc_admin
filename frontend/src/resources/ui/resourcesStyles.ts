/** Combinações de classes da área de recursos (ADR-024): só composição de estilos existentes. */
import {
  CATALOG_MESSAGE_CLASS,
  CATALOG_STATUS_CLASS,
  MESSAGE_LINK_CLASS,
  SECTION_TITLE_CLASS,
  STATUS_BADGE_CLASS,
} from '../../catalog/ui/catalogStyles'

/** Mensagens da área (carregamento, lista vazia, fim da lista e erros). */
export const RESOURCE_MESSAGE_CLASS = CATALOG_MESSAGE_CLASS

/** Região de status com aviso de sucesso; continua no DOM quando vazia. */
export const RESOURCE_STATUS_CLASS = CATALOG_STATUS_CLASS

export const RESOURCE_LINK_CLASS = MESSAGE_LINK_CLASS
export const RESOURCE_SECTION_TITLE_CLASS = SECTION_TITLE_CLASS
export const RESOURCE_BADGE_CLASS = STATUS_BADGE_CLASS

/** Navegação interna da área: quebra em várias linhas em telas estreitas. */
export const RESOURCES_NAV_CLASS = 'mb-6 flex flex-wrap gap-x-5 gap-y-2 border-b border-line pb-3'
export const RESOURCES_NAV_LINK_CLASS =
  'text-sm font-bold text-ink-soft aria-[current=page]:text-brand-ink aria-[current=page]:underline'

/** Lista de dados do recurso (código, descrição, estado). */
export const RESOURCE_DATA_LIST_CLASS = 'mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]'
export const RESOURCE_DATA_LABEL_CLASS = 'font-bold text-ink-soft'
