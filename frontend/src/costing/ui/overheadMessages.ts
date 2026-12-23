// Textos da taxa de overhead (contracts/ui-costs.md › Taxa de overhead). Sem React. Todo texto é
// próprio, em português; a mensagem da API não é exibida.
import { isUncertain, type CostingConflictCode, type CostingError } from '../domain/costingError'
import type { EffectiveFromError, HourlyRateError } from '../domain/overheadRateDraft'
import { costingErrorMessage } from './costingMessages'

export type OverheadOperation = 'query' | 'create' | 'cancel'

export interface OverheadMessage {
  readonly text: string
  /** A escrita pode ter sido aplicada: "Tentar de novo" reutiliza a mesma chave. */
  readonly uncertain: boolean
}

export const OVERHEAD_TITLE = 'Taxa de overhead'
export const NO_OVERHEAD_RATE = 'Nenhuma taxa de overhead vigente.'
export const OVERHEAD_NOTE =
  'A taxa cobre custos indiretos (aluguel, administração, energia geral). Não inclua depreciação, energia e manutenção das máquinas cadastradas: elas já estão nas taxas de máquina.'
export const OVERHEAD_EMPTY = 'Nenhuma taxa cadastrada.'
export const OVERHEAD_ADDED = 'Taxa incluída.'
export const OVERHEAD_CANCELLED = 'Taxa cancelada.'
export const OVERHEAD_LOADING = 'Carregando taxa de overhead…'
export const NO_END = 'Sem fim'

export const HOURLY_RATE_ERRORS: Record<HourlyRateError, string> = {
  required: 'Informe o valor.',
  invalid: 'Valor inválido.',
  too_many_decimals: 'Use até seis casas decimais.',
  too_large: 'O valor máximo é 999.999.999,999999.',
}

export const EFFECTIVE_FROM_ERRORS: Record<EffectiveFromError, string> = {
  required: 'Informe a data.',
  out_of_range: 'Use uma data entre 01/01/2000 e 31/12/9999.',
}

const CODE_TEXT: Partial<Record<CostingConflictCode, string>> = {
  rate_not_after_latest: 'A taxa precisa começar depois da última taxa cadastrada.',
  rate_before_today: 'A nova taxa não pode começar antes de hoje.',
  rate_already_effective: 'Esta taxa já começou a valer e não pode ser cancelada.',
  idempotency_key_reused: 'Esta tentativa já foi usada. Feche e tente de novo.',
}

/** Códigos aceitos por operação (os demais viram a mensagem genérica de conflito). */
const OPERATION_CODES: Record<'create' | 'cancel', readonly CostingConflictCode[]> = {
  create: ['rate_not_after_latest', 'rate_before_today', 'idempotency_key_reused'],
  cancel: ['rate_already_effective'],
}

const CREATE_UNCERTAIN = 'Não foi possível confirmar se a taxa foi incluída.'
const CANCEL_UNCERTAIN = 'Não foi possível confirmar o cancelamento. Confira o histórico.'
const SERVICE = 'O serviço está indisponível. Tente novamente em instantes.'
const VALIDATION = 'Confira os dados informados.'
const FORBIDDEN = 'Você não tem permissão para fazer isso.'
const SESSION = 'Não foi possível confirmar sua sessão. Envie novamente.'
const CONFLICT =
  'Não foi possível salvar por conflito com os dados atuais. Recarregue e tente de novo.'
const NOT_FOUND = 'Esta taxa não está disponível.'

/** Mensagem de uma falha de consulta, inclusão ou cancelamento da taxa de overhead. */
export function overheadErrorMessage(
  operation: OverheadOperation,
  error: CostingError,
): OverheadMessage {
  if (operation === 'query') {
    const { text } = costingErrorMessage('query', error)
    return { text, uncertain: false }
  }
  const { code } = error
  if (code && OPERATION_CODES[operation].includes(code) && CODE_TEXT[code]) {
    return { text: CODE_TEXT[code], uncertain: false }
  }
  const settled = (text: string): OverheadMessage => ({ text, uncertain: false })
  switch (error.kind) {
    case 'validation':
      return settled(VALIDATION)
    case 'forbidden':
      return settled(FORBIDDEN)
    case 'unauthorized':
      return settled(SESSION)
    case 'not_found':
      return settled(NOT_FOUND)
    case 'conflict':
      return settled(CONFLICT)
    default: {
      const uncertain = isUncertain(error)
      const base = operation === 'create' ? CREATE_UNCERTAIN : CANCEL_UNCERTAIN
      // Só a inclusão tem "Tentar de novo"; cancelar é conferido no histórico.
      return {
        text: error.kind === 'unavailable' ? SERVICE : base,
        uncertain: uncertain && operation === 'create',
      }
    }
  }
}
