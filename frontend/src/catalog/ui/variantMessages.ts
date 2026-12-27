// Textos de variantes por operação e erro (contracts/ui-routes.md). Sem dependência de React.
import type { CatalogError } from '../domain/category'
import { commonMutationMessage, general, PRODUCT_GONE, queryMessage } from './productMessages'

export type VariantOperation = 'query' | 'create' | 'update' | 'archive'

export type VariantMessageField = 'name' | 'sku' | 'price' | 'options' | 'general'

export interface VariantMessage {
  readonly field: VariantMessageField
  readonly text: string
  /** A operação pode ter sido aplicada: conferir os dados, sem reenvio automático. */
  readonly uncertain: boolean
}

export const VARIANT_GONE = 'Esta variante não está mais disponível.'

export const VARIANT_SUCCESS = {
  created: 'Variante criada.',
  updated: 'Variante atualizada.',
  archived: 'Variante arquivada.',
} as const

const SAVE_UNCERTAIN =
  'Não foi possível confirmar se a variante foi salva. Confira antes de tentar de novo.'

function saveMessage(operation: 'create' | 'update', error: CatalogError): VariantMessage {
  switch (error.kind) {
    case 'conflict':
      if (error.reason === 'duplicate_sku') {
        return {
          field: 'sku',
          text: 'Este SKU já é usado por outra variante da loja, inclusive arquivada.',
          uncertain: false,
        }
      }
      if (error.reason === 'duplicate_variant_combination') {
        return {
          field: 'options',
          text: 'Outra variante deste produto já tem essas opções.',
          uncertain: false,
        }
      }
      if (error.reason === 'active_variant_needs_price') {
        return {
          field: 'price',
          text: 'O produto está ativo e não tem preço. Defina o preço desta variante ou o do produto.',
          uncertain: false,
        }
      }
      return general('Não foi possível salvar: a variante conflita com outra existente.')
    case 'validation':
      return general('Não foi possível salvar. Verifique o nome, o SKU, o preço e as opções.')
    case 'not_found':
      return general(
        operation === 'create'
          ? PRODUCT_GONE
          : 'Esta variante ou o produto não está mais disponível.',
      )
    default:
      return commonMutationMessage(error, SAVE_UNCERTAIN)
  }
}

function archiveMessage(error: CatalogError): VariantMessage {
  switch (error.kind) {
    case 'conflict':
      return general('Esta é a única variante ativa de um produto ativo. Arquive o produto antes.')
    case 'not_found':
      return general(VARIANT_GONE)
    default:
      return commonMutationMessage(
        error,
        'Não foi possível confirmar se a variante foi arquivada. Confira.',
      )
  }
}

export function variantErrorMessage(
  operation: VariantOperation,
  error: CatalogError,
): VariantMessage {
  if (operation === 'query') return queryMessage(error)
  if (operation === 'archive') return archiveMessage(error)
  return saveMessage(operation, error)
}
