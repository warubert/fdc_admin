// Textos do custeio por operação e erro (contracts/ui-costs.md). Sem React. Todo texto é próprio,
// em português; a mensagem da API não é exibida. As seções "Overhead" são acrescentadas pela
// história da taxa de overhead (US4).
import { isUncertain, type CostingConflictCode, type CostingError } from '../domain/costingError'
import type { MarginUnavailableReason } from '../domain/marginText'

export { NO_PERMISSION_AREA, SERVICE_UNAVAILABLE } from '../../engineering/ui/specificationMessages'

export type CostingOperation = 'query' | 'fix'

export interface CostingMessage {
  readonly text: string
  /** A escrita pode ter sido aplicada: "Tentar de novo" reutiliza a mesma chave. */
  readonly uncertain: boolean
  /** Oferece "Recarregar custo" (o custo mudou ou a chave não serve mais). */
  readonly reload: boolean
}

// --- Valores ausentes (nunca zero) ---
export const UNAVAILABLE = 'Indisponível'
export const NO_COST = 'Sem custo'
export const NO_MACHINE = 'Sem máquina'
export const NO_PRICE = 'Sem preço'
export const NO_STANDARD = 'Sem padrão'
export const NO_STANDARD_COST = 'Sem custo padrão.'

// --- Página e recursos ---
export const VARIANT_UNAVAILABLE = 'Esta variante não está disponível.'
export const STANDARD_UNAVAILABLE = 'Este custo padrão não está disponível.'
export const FIX_SUCCESS = 'Custo padrão fixado.'
const QUERY_FAILED = 'Não foi possível carregar. Tente novamente.'
const SESSION = 'Não foi possível confirmar sua sessão. Envie novamente.'
const FORBIDDEN = 'Você não tem permissão para fazer isso.'
const VALIDATION = 'Confira os dados informados.'
const CONFLICT =
  'Não foi possível salvar por conflito com os dados atuais. Recarregue e tente de novo.'
const FIX_UNCERTAIN = 'Não foi possível confirmar se o custo padrão foi fixado.'
const SERVICE = 'O serviço está indisponível. Tente novamente em instantes.'

/** Textos dos `409` refinados, por código; só os documentados na operação chegam aqui. */
const CODE_TEXT: Partial<Record<CostingConflictCode, string>> = {
  incomplete_estimate: 'O custo ficou incompleto. Recarregue o custo e resolva as pendências.',
  no_current_specification: 'A variante não tem mais ficha técnica vigente.',
  archived_variant: 'A variante foi arquivada.',
  idempotency_key_reused: 'Esta tentativa já foi usada. Feche e tente de novo.',
}

/** Códigos que pedem recarregar o custo antes de qualquer nova ação. */
const RELOAD_CODES: readonly CostingConflictCode[] = [
  'incomplete_estimate',
  'no_current_specification',
  'archived_variant',
  'idempotency_key_reused',
]

const message = (text: string, reload = false, uncertain = false): CostingMessage => ({
  text,
  reload,
  uncertain,
})

function queryMessage(error: CostingError): CostingMessage {
  switch (error.kind) {
    case 'forbidden':
      return message('Você não tem permissão para acessar esta área.')
    case 'unavailable':
      return message(SERVICE)
    default:
      return message(QUERY_FAILED)
  }
}

/**
 * Mensagem de uma falha. O código refinado vale só quando o gateway o aceitou para a operação.
 * Na fixação do padrão o resultado incerto pede "Tentar de novo" com a mesma chave.
 */
export function costingErrorMessage(
  operation: CostingOperation,
  error: CostingError,
): CostingMessage {
  if (operation === 'query') return queryMessage(error)
  const { code } = error
  if (code && CODE_TEXT[code]) return message(CODE_TEXT[code], RELOAD_CODES.includes(code))
  switch (error.kind) {
    case 'validation':
      return message(VALIDATION)
    case 'forbidden':
      return message(FORBIDDEN)
    case 'unauthorized':
      return message(SESSION)
    case 'not_found':
      return message(VARIANT_UNAVAILABLE)
    case 'conflict':
      return message(CONFLICT)
    default:
      if (!isUncertain(error)) return message(FIX_UNCERTAIN)
      return message(error.kind === 'unavailable' ? SERVICE : FIX_UNCERTAIN, false, true)
  }
}

// --- Fixar custo padrão: motivo da ação indisponível ---
export const FIX_BLOCKED_TEXT = {
  archived: 'Variante arquivada não recebe custo padrão.',
  no_specification: 'Sem ficha técnica vigente, não há custo para fixar.',
  incomplete: 'Resolva as pendências do custo para fixar o custo padrão.',
} as const

// --- Margem ---
const MARGIN_REASON_TEXT: Record<MarginUnavailableReason, string> = {
  no_price: 'sem preço',
  incomplete: 'custo incompleto',
  no_specification: 'sem ficha vigente',
  no_standard: 'sem custo padrão',
  zero_price: 'preço zero',
}

export const marginReasonText = (reason: MarginUnavailableReason | null): string =>
  reason ? `${UNAVAILABLE} — ${MARGIN_REASON_TEXT[reason]}` : UNAVAILABLE

// --- Situação da estimativa ---
export const ESTIMATE_STATUS_LABEL = {
  complete: 'Completo',
  incomplete: 'Incompleto',
  no_current_specification: 'Sem ficha vigente',
} as const

export const ITEM_KIND_LABEL = {
  direct_material: 'Material direto',
  packaging: 'Embalagem',
} as const

// --- Custo real e variação (etapa 14) ---
export const COST_NOT_STARTED = 'Esta ordem ainda não foi iniciada e não tem custo real.'
export const COST_ORDER_NOT_FOUND = 'Ordem não encontrada.'
export const COST_LOADING = 'Carregando custo real…'
export const VARIANCE_LOADING = 'Carregando variação…'
export const PROVISIONAL_COST = 'Provisório — recalculado a cada consulta'
export const INCOMPLETE_COST = 'Custo incompleto'
export const NO_COST_LINES = 'Nenhum lançamento de custo ainda.'
export const EMPLOYEE_HIDDEN = 'Colaborador oculto'
export const UNKNOWN_EMPLOYEE = 'Colaborador não identificado'
export const STANDARD_FROZEN_NOTE = 'Custo padrão congelado na liberação'

export const REPORT_PERIOD_REFUSED = 'Período inválido para a API.'

// --- Overhead (US4): textos e códigos próprios entram nesta seção ---
