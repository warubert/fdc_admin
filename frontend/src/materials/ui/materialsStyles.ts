/** Combinações de classes da área de materiais (ADR-024): só composição de estilos existentes. */
import {
  CATALOG_MESSAGE_CLASS,
  CATALOG_STATUS_CLASS,
  MESSAGE_LINK_CLASS,
  SECTION_TITLE_CLASS,
  STATUS_BADGE_CLASS,
} from '../../catalog/ui/catalogStyles'

/** Mensagens da área (carregamento, lista vazia, fim da lista e erros). */
export const MATERIAL_MESSAGE_CLASS = CATALOG_MESSAGE_CLASS

/** Região de status com aviso de sucesso; continua no DOM quando vazia. */
export const MATERIAL_STATUS_CLASS = CATALOG_STATUS_CLASS

export const MATERIAL_LINK_CLASS = MESSAGE_LINK_CLASS
export const MATERIAL_SECTION_TITLE_CLASS = SECTION_TITLE_CLASS
export const MATERIAL_BADGE_CLASS = STATUS_BADGE_CLASS

/** Lista de dados do material (categoria, unidade-base, estado). */
export const MATERIAL_DATA_LIST_CLASS = 'mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]'
export const MATERIAL_DATA_LABEL_CLASS = 'font-bold text-ink-soft'

/** Linha de uma conversão: rótulo, frase do fator e ação. */
export const CONVERSION_ROW_CLASS =
  'flex flex-wrap items-center justify-between gap-2 border-b border-line py-2.5 text-sm'
