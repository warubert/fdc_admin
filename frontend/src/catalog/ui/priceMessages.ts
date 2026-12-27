// Textos dos campos de preço do catálogo. Sem dependência de React.
import type { PriceInputError } from '../domain/price'

export const PRICE_INPUT_ERRORS: Record<PriceInputError, string> = {
  required: 'Informe o preço.',
  negative: 'O preço não pode ser negativo.',
  too_many_decimals: 'Use no máximo duas casas decimais.',
  too_large: 'Valor acima do permitido (até 12 dígitos antes da vírgula).',
  invalid: 'Valor inválido. Ex.: 129,90 ou 1.234,56.',
}

export const PRICE_HINT = 'Use vírgula para os centavos. Ex.: 129,90'

/** Rótulos da origem do preço de venda da variante. */
export const PRICE_FROM_PRODUCT = 'preço do produto'
export const PRICE_MISSING = 'Sem preço'
