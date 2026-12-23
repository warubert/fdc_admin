// Textos da valorização (contracts/ui-costs.md; research R6). Sem React e sem texto do servidor:
// a mensagem em inglês da API nunca é exibida.
import type { ValuationError } from '../domain/valuationError'
import { isUncertain } from '../domain/valuationError'
import type { OpeningValuationErrors, RevaluationErrors } from '../domain/valuationDraft'

export const SECTION_TITLE = 'Valorização'
export const HISTORY_TITLE = 'Histórico valorizado'
export const SUMMARY_LOADING = 'Carregando valorização…'
export const SUMMARY_FAILED = 'Valorização indisponível.'
export const ENTRIES_LOADING = 'Carregando histórico valorizado…'
export const ENTRIES_FAILED = 'Não foi possível carregar o histórico valorizado.'
export const ENTRIES_EMPTY = 'Nenhum registro valorizado.'
export const ENTRIES_NO_OLDER = 'Não há registros mais antigos.'
export const RETRY = 'Tentar de novo'

export const OPENING_SUCCESS = 'Saldo valorizado.'
export const revaluationSuccess = (difference: string) =>
  `Reavaliação registrada: diferença de ${difference}.`

export const VALIDATION = 'Confira os dados informados.'
export const GENERIC_CONFLICT =
  'Não foi possível registrar: o estado do item mudou. Recarregue e tente de novo.'
const FORBIDDEN = 'Você não tem permissão para fazer isso.'
const SESSION = 'Não foi possível confirmar sua sessão. Envie novamente.'
const UNAVAILABLE = 'O serviço está indisponível. Tente novamente em instantes.'
const GONE = 'Este item não está mais disponível.'
const OPENING_UNCERTAIN =
  'Não foi possível confirmar se o saldo foi valorizado. Tentar de novo usa a mesma chave e não duplica o registro.'
const REVALUATION_UNCERTAIN =
  'Não foi possível confirmar se a reavaliação foi registrada. Tentar de novo usa a mesma chave e não duplica o registro.'

/** Mensagens próprias por código `409` conhecido (research R6); os demais usam a genérica. */
const CONFLICT_BY_CODE: Record<string, string> = {
  already_valued: 'Este saldo já tem custo. Recarregue para ver o valor atual.',
  no_stock: 'O item não tem saldo para valorizar. Recarregue e tente de novo.',
  not_valued: 'Este saldo ainda não tem custo. Valorize o saldo antes de reavaliar.',
  idempotency_key_reused: 'Esta tentativa já foi usada. Feche e tente de novo.',
}

export type ValuationOperation = 'opening' | 'revaluation'

export interface ValuationMessage {
  readonly text: string
  /** A escrita pode ter sido aplicada: a nova tentativa reutiliza a chave. */
  readonly uncertain: boolean
}

const message = (text: string, uncertain = false): ValuationMessage => ({ text, uncertain })

/** Mensagem da recusa de uma escrita, por tipo de erro e código conhecido. */
export function valuationWriteMessage(
  operation: ValuationOperation,
  error: ValuationError,
): ValuationMessage {
  switch (error.kind) {
    case 'conflict':
      return message((error.code && CONFLICT_BY_CODE[error.code]) || GENERIC_CONFLICT)
    case 'validation':
      return message(VALIDATION)
    case 'not_found':
      return message(GONE)
    case 'forbidden':
      return message(FORBIDDEN)
    case 'unauthorized':
      return message(SESSION)
    case 'unavailable':
      return message(UNAVAILABLE, true)
    default:
      return message(
        operation === 'opening' ? OPENING_UNCERTAIN : REVALUATION_UNCERTAIN,
        isUncertain(error),
      )
  }
}

const COST_ERRORS: Record<NonNullable<OpeningValuationErrors['unitCost']>, string> = {
  required: 'Informe o custo unitário.',
  invalid: 'Valor inválido. Ex.: 12,50 ou 0,125.',
  negative: 'O custo não pode ser negativo.',
  too_many_decimals: 'Use no máximo seis casas decimais.',
  too_large: 'Valor acima do permitido (até 12 dígitos antes da vírgula).',
  ambiguous_dot: 'Use vírgula para separar as casas decimais.',
}

export const OPENING_UNIT_ERROR = 'Escolha uma das unidades habilitadas do material.'

export function openingFieldMessage<K extends keyof OpeningValuationErrors>(
  field: K,
  error: NonNullable<OpeningValuationErrors[K]>,
): string {
  if (field === 'unitCode') return OPENING_UNIT_ERROR
  return COST_ERRORS[error as keyof typeof COST_ERRORS]
}

const VALUE_ERRORS: Record<NonNullable<RevaluationErrors['stockValue']>, string> = {
  required: 'Informe o novo valor.',
  invalid: 'Valor inválido. Ex.: 150,00.',
  negative: 'O valor não pode ser negativo.',
  too_many_decimals: 'Use no máximo duas casas decimais.',
  too_large: 'Valor acima do permitido (até 12 dígitos antes da vírgula).',
  ambiguous_dot: 'Use vírgula para separar as casas decimais.',
  unchanged: 'O novo valor é igual ao valor atual.',
}
const REASON_ERRORS: Record<NonNullable<RevaluationErrors['reason']>, string> = {
  required: 'Informe o motivo.',
  too_long: 'Use no máximo 500 caracteres.',
}

export function revaluationFieldMessage<K extends keyof RevaluationErrors>(
  field: K,
  error: NonNullable<RevaluationErrors[K]>,
): string {
  const table = (field === 'stockValue' ? VALUE_ERRORS : REASON_ERRORS) as Record<string, string>
  return table[error as string]
}
