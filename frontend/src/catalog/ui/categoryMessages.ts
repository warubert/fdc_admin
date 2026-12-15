// Textos de categorias por operação e erro (contracts/ui-routes.md). Sem dependência de React.
import { isUncertain, type CatalogError } from '../domain/category'

export type CategoryOperation = 'list' | 'create' | 'update' | 'delete'

/** Onde a mensagem aparece no formulário. */
export type MessageField = 'slug' | 'parent' | 'general'

export interface CategoryMessage {
  readonly field: MessageField
  readonly text: string
  /** A operação pode ter sido aplicada: conferir a lista, sem reenvio automático. */
  readonly uncertain: boolean
}

export const CATEGORY_GONE = 'Esta categoria não está mais disponível.'

export const SUCCESS_MESSAGES = {
  created: 'Categoria criada.',
  updated: 'Categoria atualizada.',
  deleted: 'Categoria excluída.',
} as const

const UNAVAILABLE = 'Serviço temporariamente indisponível. Tente novamente em instantes.'
const NETWORK = 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.'
const FORBIDDEN = 'Você não tem permissão para esta ação.'
const SESSION = 'Não foi possível confirmar sua sessão. Envie novamente.'
const SAVE_INVALID = 'Não foi possível salvar. Verifique o nome e o slug.'
const SAVE_UNCERTAIN =
  'Não foi possível confirmar se a categoria foi salva. Confira a lista antes de tentar de novo.'
const CYCLE =
  'Não foi possível salvar. Uma categoria não pode ficar dentro de si mesma nem de uma descendente; verifique também o slug.'

const general = (text: string, uncertain = false): CategoryMessage => ({
  field: 'general',
  text,
  uncertain,
})

function listMessage(error: CatalogError): CategoryMessage {
  switch (error.kind) {
    case 'unavailable':
      return general(UNAVAILABLE)
    case 'network':
    case 'unexpected':
      return general(NETWORK)
    case 'forbidden':
      return general('Você não tem permissão para ver as categorias desta loja.')
    default:
      return general('Não foi possível carregar as categorias.')
  }
}

function saveMessage(error: CatalogError, parentChanged: boolean): CategoryMessage {
  switch (error.kind) {
    case 'conflict':
      return {
        field: 'slug',
        text: 'Este slug já está em uso por outra categoria.',
        uncertain: false,
      }
    case 'not_found':
      return {
        field: 'parent',
        text: 'A categoria pai escolhida não está mais disponível.',
        uncertain: false,
      }
    case 'validation':
      return general(parentChanged ? CYCLE : SAVE_INVALID)
    case 'forbidden':
      return general(FORBIDDEN)
    case 'unauthorized':
      return general(SESSION)
    case 'unavailable':
      return general(UNAVAILABLE)
    default:
      return general(SAVE_UNCERTAIN, isUncertain(error))
  }
}

function deleteMessage(error: CatalogError): CategoryMessage {
  switch (error.kind) {
    case 'conflict':
      return general(
        'Só é possível excluir categorias sem subcategorias e sem produtos associados.',
      )
    case 'not_found':
      return general(CATEGORY_GONE)
    case 'forbidden':
      return general(FORBIDDEN)
    case 'unauthorized':
      return general(SESSION)
    case 'unavailable':
      return general(UNAVAILABLE)
    default:
      return general(
        'Não foi possível confirmar se a categoria foi excluída. Confira a lista.',
        isUncertain(error),
      )
  }
}

/**
 * Mensagem por operação e erro. Em edição, `parentChanged` indica que a categoria pai foi
 * alterada (o `422` do servidor não distingue ciclo de slug inválido; research R6).
 */
export function categoryErrorMessage(
  operation: CategoryOperation,
  error: CatalogError,
  { parentChanged = false }: { parentChanged?: boolean } = {},
): CategoryMessage {
  if (operation === 'list') return listMessage(error)
  if (operation === 'delete') return deleteMessage(error)
  return saveMessage(error, operation === 'update' && parentChanged)
}
