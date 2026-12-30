// Textos de produtos por operação e erro (contracts/ui-routes.md). Sem dependência de React.
import { isUncertain, type CatalogError } from '../domain/category'

/** `query`: consultas; `save`: criar ou editar; `categories`: salvar as associações. */
export type ProductOperation = 'query' | 'save' | 'activate' | 'archive' | 'categories'

/** Onde a mensagem aparece. */
export type ProductMessageField = 'slug' | 'price' | 'general'

export interface ProductMessage {
  readonly field: ProductMessageField
  readonly text: string
  /** A operação pode ter sido aplicada: conferir os dados, sem reenvio automático. */
  readonly uncertain: boolean
  /** Ação oferecida junto da mensagem (ativação recusada por falta de variante ativa). */
  readonly action?: 'add_variant'
}

export const PRODUCT_GONE = 'Este produto não está disponível.'
export const UNAVAILABLE = 'Serviço temporariamente indisponível. Tente novamente em instantes.'
export const NETWORK =
  'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.'
export const FORBIDDEN = 'Você não tem permissão para esta ação.'
export const SESSION = 'Não foi possível confirmar sua sessão. Envie novamente.'
export const QUERY_FAILED = 'Não foi possível carregar os dados.'
export const QUERY_FORBIDDEN = 'Você não tem permissão para ver os produtos desta loja.'

/** Orientação junto da ativação quando o produto não tem variante ativa (FR-018). */
export const ACTIVE_VARIANT_HINT = 'É preciso ao menos uma variante ativa para ativar o produto.'

export const PRODUCT_SUCCESS = {
  created: 'Produto criado.',
  updated: 'Produto atualizado.',
  activate: 'Produto ativado.',
  reactivate: 'Produto reativado.',
  archive: 'Produto arquivado.',
  categories: 'Categorias atualizadas.',
} as const

const UNCERTAIN: Record<Exclude<ProductOperation, 'query'>, string> = {
  save: 'Não foi possível confirmar se o produto foi salvo. Confira antes de tentar de novo.',
  activate: 'Não foi possível confirmar se o estado mudou. Confira antes de tentar de novo.',
  archive: 'Não foi possível confirmar se o estado mudou. Confira antes de tentar de novo.',
  categories:
    'Não foi possível confirmar se as categorias foram salvas. Confira antes de tentar de novo.',
}

export const general = (text: string, uncertain = false) => ({
  field: 'general' as const,
  text,
  uncertain,
})

/** Mensagem das consultas (lista, produto, variantes, categorias). */
export function queryMessage(error: CatalogError, notFound = PRODUCT_GONE) {
  switch (error.kind) {
    case 'not_found':
      return general(notFound)
    case 'forbidden':
      return general(QUERY_FORBIDDEN)
    case 'unavailable':
      return general(UNAVAILABLE)
    case 'network':
    case 'unexpected':
      return general(NETWORK)
    default:
      return general(QUERY_FAILED)
  }
}

/** Erros comuns às mutações; `null` quando a operação define o texto. */
export function commonMutationMessage(error: CatalogError, uncertainText: string) {
  switch (error.kind) {
    case 'forbidden':
      return general(FORBIDDEN)
    case 'unauthorized':
      return general(SESSION)
    case 'unavailable':
      return general(UNAVAILABLE)
    default:
      return general(uncertainText, isUncertain(error))
  }
}

export function productErrorMessage(
  operation: ProductOperation,
  error: CatalogError,
): ProductMessage {
  if (operation === 'query') return queryMessage(error)
  if (error.kind === 'not_found') {
    return general(
      operation === 'categories'
        ? 'Uma das categorias escolhidas ou o produto não está mais disponível. Nenhuma categoria foi alterada.'
        : PRODUCT_GONE,
    )
  }
  if (operation === 'save' && error.kind === 'conflict') {
    if (error.reason === 'active_variant_needs_price') {
      return {
        field: 'price',
        text: 'O produto está ativo e tem variante ativa sem preço próprio. Defina o preço do produto ou o da variante.',
        uncertain: false,
      }
    }
    return { field: 'slug', text: 'Este slug já está em uso por outro produto.', uncertain: false }
  }
  if (error.kind === 'validation') {
    if (operation === 'save') {
      return general(
        'Não foi possível salvar. Verifique o nome, a descrição, o preço e as medidas.',
      )
    }
    if (operation === 'activate' && error.reason === 'product_needs_price') {
      return general(
        'Para ativar, toda variante ativa precisa de preço. Defina o preço do produto ou o da variante.',
      )
    }
    if (operation === 'activate') {
      return {
        ...general('Para ativar, o produto precisa de ao menos uma variante ativa.'),
        action: 'add_variant',
      }
    }
    if (operation === 'categories') return general('Não foi possível salvar as categorias.')
  }
  return commonMutationMessage(error, UNCERTAIN[operation])
}
