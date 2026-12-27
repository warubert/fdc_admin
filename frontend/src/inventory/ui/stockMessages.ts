// Textos do estoque da variante. Sem dependência de React e sem texto do servidor.
import type { CatalogError } from '../../catalog/domain/category'
import { VARIANT_GONE } from '../../catalog/ui/variantMessages'
import { commonMutationMessage, general } from '../../catalog/ui/productMessages'
import type { StockDraftErrors } from '../domain/stockDraft'
import { formatQuantity } from '../domain/stockFormat'

export const STOCK_LOADING = 'Carregando estoque…'
export const STOCK_FAILED = 'Estoque indisponível.'
export const VARIANT_UNAVAILABLE_TITLE = 'Esta variante não está disponível.'

const NOTE_TOO_LONG = 'Use no máximo 500 caracteres.'

type StockFieldErrors = {
  [Field in keyof StockDraftErrors]-?: Record<NonNullable<StockDraftErrors[Field]>, string>
}

const STOCK_FIELD_ERRORS: StockFieldErrors = {
  quantity: {
    required: 'Informe a quantidade.',
    invalid: 'Use apenas números inteiros.',
    negative: 'A quantidade não pode ser negativa.',
    too_large: 'Quantidade acima do permitido (até 9 dígitos).',
  },
  note: { too_long: NOTE_TOO_LONG },
}

/** Texto do erro de um campo do diálogo "Definir quantidade". */
export function stockFieldMessage<K extends keyof StockFieldErrors>(
  field: K,
  error: NonNullable<StockDraftErrors[K]>,
): string {
  return (STOCK_FIELD_ERRORS[field] as Record<string, string>)[error]
}

const MOVEMENT_FIELD_ERRORS = {
  reason: { required: 'Selecione o motivo.' },
  note: { required_for_other: 'Descreva o motivo na observação.', too_long: NOTE_TOO_LONG },
} as const

/** Texto do erro do motivo e da observação dos movimentos manuais (usado pelos materiais). */
export function movementFieldMessage(
  field: keyof typeof MOVEMENT_FIELD_ERRORS,
  error: string,
): string {
  return (MOVEMENT_FIELD_ERRORS[field] as Record<string, string>)[error]
}

/** Aviso depois de definir a quantidade; `changed` indica se um ajuste foi gravado. */
export function stockSetSuccess({
  previousQuantity,
  quantity,
  changed,
}: {
  previousQuantity: number
  quantity: number
  changed: boolean
}): string {
  if (!changed) return `O estoque já era de ${formatQuantity(quantity)} Nada foi alterado.`
  return `Estoque atualizado de ${formatQuantity(previousQuantity)} para ${formatQuantity(quantity)}`
}

const CONFLICT =
  'Este envio conflita com um anterior. Feche o diálogo, confira o histórico e defina a quantidade de novo.'
const REFUSED = 'O servidor recusou a quantidade. Use um número inteiro igual ou maior que zero.'
const SAVE_UNCERTAIN =
  'Não foi possível confirmar se o estoque foi atualizado. Tentar de novo usa a mesma chave e não altera o estoque duas vezes.'

export interface StockSetMessage {
  readonly field: 'general'
  readonly text: string
  /** A definição pode ter sido aplicada: a nova tentativa reutiliza a chave. */
  readonly uncertain: boolean
}

/** Mensagem de falha ao definir a quantidade, por tipo de erro. */
export function stockSetMessage(error: CatalogError): StockSetMessage {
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
