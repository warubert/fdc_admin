// Textos do preço (contracts/ui-price.md). Sem dependência de React e sem texto do servidor.
import type { CatalogError } from '../../catalog/domain/category'
import { VARIANT_GONE } from '../../catalog/ui/variantMessages'
import { commonMutationMessage, general } from '../../catalog/ui/productMessages'
import type { PriceInputError } from '../domain/price'

export const PRICE_LOADING = 'Carregando preço…'
export const PRICE_MISSING = 'Sem preço'
export const PRICE_FAILED = 'Preço indisponível.'
export const PRICE_SUCCESS = 'Preço salvo.'
export const ZERO_CONFIRMATION = 'A variante ficará com preço R$ 0,00.'

export const PRICE_INPUT_ERRORS: Record<PriceInputError, string> = {
  required: 'Informe o preço.',
  negative: 'O preço não pode ser negativo.',
  too_many_decimals: 'Use no máximo duas casas decimais.',
  too_large: 'Valor acima do permitido (até 12 dígitos antes da vírgula).',
  invalid: 'Valor inválido. Ex.: 129,90 ou 1.234,56.',
}

const SAVE_UNCERTAIN =
  'Não foi possível confirmar se o preço foi salvo. Confira antes de tentar de novo.'

export interface PriceMessage {
  /** `price`: junto do campo; `general`: alerta do formulário. */
  readonly field: 'price' | 'general'
  readonly text: string
  /** A gravação pode ter sido aplicada: conferir o preço, sem reenvio automático. */
  readonly uncertain: boolean
}

/** Mensagem da gravação do preço por tipo de erro. */
export function priceSaveMessage(error: CatalogError): PriceMessage {
  switch (error.kind) {
    case 'validation':
      return {
        field: 'price',
        text: 'O servidor recusou o valor. Verifique o preço.',
        uncertain: false,
      }
    case 'not_found':
      return general(VARIANT_GONE)
    default:
      return commonMutationMessage(error, SAVE_UNCERTAIN)
  }
}
