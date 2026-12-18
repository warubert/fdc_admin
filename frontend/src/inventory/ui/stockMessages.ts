// Textos do estoque (contracts/ui-stock.md). Sem dependência de React e sem texto do servidor.
import type { CatalogError } from '../../catalog/domain/category'
import { VARIANT_GONE } from '../../catalog/ui/variantMessages'
import { commonMutationMessage, general } from '../../catalog/ui/productMessages'
import type { MovementDraftErrors } from '../domain/movementDraft'

export const STOCK_LOADING = 'Carregando estoque…'
export const STOCK_FAILED = 'Estoque indisponível.'
export const STOCK_SUCCESS = 'Movimento registrado.'
export const VARIANT_UNAVAILABLE_TITLE = 'Esta variante não está disponível.'

type FieldErrors = {
  [Field in keyof MovementDraftErrors]-?: Record<NonNullable<MovementDraftErrors[Field]>, string>
}

const FIELD_ERRORS: FieldErrors = {
  quantity: {
    required: 'Informe a quantidade.',
    invalid: 'Use apenas números inteiros.',
    zero: 'A quantidade não pode ser zero.',
    negative_not_allowed: 'Informe um número maior que zero. Para reduzir, use Saída ou Ajuste.',
    too_large: 'Quantidade acima do permitido (até 9 dígitos).',
  },
  reason: { required: 'Selecione o motivo.' },
  note: {
    required_for_other: 'Descreva o motivo na observação.',
    too_long: 'Use no máximo 500 caracteres.',
  },
  unitCost: {
    required: 'Valor inválido. Ex.: 12,50 ou 0,125.',
    invalid: 'Valor inválido. Ex.: 12,50 ou 0,125.',
    negative: 'O custo não pode ser negativo.',
    too_many_decimals: 'Use no máximo seis casas decimais.',
    too_large: 'Valor acima do permitido (até 12 dígitos antes da vírgula).',
    ambiguous_dot: 'Use vírgula para separar as casas decimais.',
  },
}

/** Texto do erro de um campo do diálogo de movimento. */
export function movementFieldMessage(field: keyof FieldErrors, error: string): string {
  return (FIELD_ERRORS[field] as Record<string, string>)[error]
}

const CONFLICT =
  'O movimento foi recusado: o saldo ficaria negativo ou fora do limite. Confira o saldo e o histórico.'
const REFUSED = 'O servidor recusou os dados do movimento. Revise os campos.'
const SAVE_UNCERTAIN =
  'Não foi possível confirmar se o movimento foi registrado. Tentar de novo usa a mesma chave e não duplica o movimento.'

export interface MovementMessage {
  readonly field: 'general'
  readonly text: string
  /** O registro pode ter sido aplicado: a nova tentativa reutiliza a chave. */
  readonly uncertain: boolean
}

/** Mensagem do registro do movimento por tipo de erro (D1: `409` genérico). */
export function movementSaveMessage(error: CatalogError): MovementMessage {
  switch (error.kind) {
    case 'conflict':
      return general(CONFLICT)
    case 'validation':
      return general(REFUSED)
    case 'not_found':
      return general(VARIANT_GONE)
    default:
      return commonMutationMessage(error, SAVE_UNCERTAIN)
  }
}
