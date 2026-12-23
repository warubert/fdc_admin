// Mensagens de erro de produção, em português, por código (contracts/ui-production.md). A mensagem
// da API nunca é exibida.
import type { ProductionConflictCode, ProductionError } from '../domain/productionError'
import { isUncertain } from '../domain/productionError'

export interface ProductionMessage {
  readonly text: string
  /** Mostrar "Recarregar ordem": o estado da ordem pode ter mudado. */
  readonly reload: boolean
  /** Mostrar "Tentar de novo": resultado incerto de uma escrita. */
  readonly retry: boolean
  /** Campo do formulário a destacar. */
  readonly field?: 'reason'
}

export const CONFLICT_MESSAGES: Record<ProductionConflictCode, string> = {
  invalid_transition: 'A ordem mudou de estado. Os dados foram atualizados.',
  stale_revision: 'A ordem foi alterada por outra pessoa. Revise e tente de novo.',
  archived_variant: 'A variante está arquivada.',
  no_current_specification: 'A variante não tem ficha técnica aprovada.',
  specification_not_current:
    'A ficha da ordem não é mais a vigente. Atualize a ficha antes de planejar.',
  inactive_reference: 'Há material, centro ou máquina inativo.',
  no_standard_cost:
    'A variante não tem custo padrão vigente. Fixe o custo padrão antes de liberar.',
  insufficient_availability: 'Material insuficiente. Confira a disponibilidade.',
  not_planned: 'A disponibilidade só existe para ordens planejadas.',
  order_not_in_progress: 'A ordem não está em produção.',
  operation_not_started: 'Inicie a operação antes de apontar tempo.',
  reason_required: 'Informe o motivo do consumo acima do planejado.',
  already_reversed: 'Este registro já foi estornado.',
  machine_not_in_work_center: 'A máquina não pertence ao centro da operação.',
  output_exceeds_planned: 'A entrega ultrapassa a quantidade planejada.',
  operations_not_completed: 'Conclua todas as operações antes de concluir a ordem.',
  insufficient_stock: 'Saldo da variante insuficiente para estornar a entrega.',
  idempotency_key_reused: 'Este envio já foi usado com outros dados. Revise e envie de novo.',
}

/** Conflitos que indicam que a ordem mudou: a ordem é recarregada e "Recarregar ordem" aparece. */
const RELOAD_CODES: readonly ProductionConflictCode[] = [
  'invalid_transition',
  'stale_revision',
  'order_not_in_progress',
  'insufficient_availability',
]

export const UNCERTAIN_MESSAGE =
  'Não foi possível confirmar o resultado. Recarregue a ordem ou tente de novo.'
export const VALIDATION_MESSAGE = 'Dados recusados pela API. Revise e tente de novo.'
export const ORDER_NOT_FOUND = 'Ordem não encontrada.'

function rateLimitedText(retryAfter: number | null | undefined): string {
  return retryAfter
    ? `Muitas requisições. Aguarde ${retryAfter} segundos e tente de novo.`
    : 'Muitas requisições. Aguarde um instante e tente de novo.'
}

/**
 * Mensagem de uma falha. Em consultas, falha de rede e resposta inesperada pedem "Tentar de
 * novo"; em escritas, o resultado é incerto e a pessoa decide entre recarregar e tentar de novo.
 */
/** Textos de 409 próprios de uma escrita, quando o código vem de mais de uma ação. */
export type ConflictTextOverrides = Partial<Record<ProductionConflictCode, string>>

/**
 * Na entrega, `operations_not_completed` vem da entrega do total, que conclui a ordem
 * (PB-004 da etapa 15).
 */
export const OUTPUT_CONFLICT_TEXTS: ConflictTextOverrides = {
  operations_not_completed:
    'A entrega do total conclui a ordem. Conclua antes todas as operações na aba Resumo.',
}

export function productionMessage(
  error: ProductionError,
  context: 'query' | 'write' = 'write',
  overrides: ConflictTextOverrides = {},
): ProductionMessage {
  const plain = (text: string): ProductionMessage => ({ text, reload: false, retry: false })
  if (error.rateLimited) return plain(rateLimitedText(error.retryAfter))
  switch (error.kind) {
    case 'conflict': {
      if (!error.code) {
        return {
          text: 'A operação não pôde ser concluída. Os dados foram atualizados.',
          reload: true,
          retry: false,
        }
      }
      return {
        text: overrides[error.code] ?? CONFLICT_MESSAGES[error.code],
        reload: RELOAD_CODES.includes(error.code),
        retry: false,
        ...(error.code === 'reason_required' ? { field: 'reason' as const } : {}),
      }
    }
    case 'validation':
      return plain(VALIDATION_MESSAGE)
    case 'not_found':
      return plain(ORDER_NOT_FOUND)
    case 'forbidden':
      return plain('Você não tem permissão para esta ação.')
    case 'unauthorized':
      return plain('Sua sessão expirou. Entre de novo.')
    case 'unavailable':
      return context === 'write' && isUncertain(error)
        ? { text: UNCERTAIN_MESSAGE, reload: true, retry: true }
        : plain('O serviço está indisponível. Tente de novo em instantes.')
    case 'network':
    case 'unexpected':
      return context === 'write'
        ? { text: UNCERTAIN_MESSAGE, reload: true, retry: true }
        : plain('Não foi possível carregar os dados. Verifique a conexão e tente de novo.')
  }
}
