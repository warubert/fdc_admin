import type { OrderError, OrderErrorReason } from '../domain/order'
import type { CancelDraftErrors } from '../domain/cancelDraft'
import { NOTE_MAX_LENGTH } from '../domain/cancelDraft'
import type { OrderFilterErrors } from '../domain/orderFilters'
import {
  CARRIER_MAX_LENGTH,
  DESCRIPTION_MAX_LENGTH,
  type EventDraftErrors,
  type ShipDraftErrors,
} from '../domain/shipmentDraft'

const CONFLICTS: Record<OrderErrorReason, string> = {
  order_transition_not_allowed:
    'O estado atual do pedido não permite esta operação. O pedido foi atualizado.',
  insufficient_stock: 'Falta estoque para expedir todos os itens. Nada foi baixado.',
  shipment_closed: 'A expedição já foi encerrada (entregue ou devolvida). O pedido foi atualizado.',
  idempotency_key_conflict: 'Este envio já foi usado com outros dados. Revise e envie de novo.',
}

/** Mensagem própria de cada recusa (contracts/ui-routes.md). */
export function orderErrorMessage(error: OrderError, context: 'read' | 'action' = 'action') {
  switch (error.kind) {
    case 'conflict':
      return error.reason ? CONFLICTS[error.reason] : 'O pedido mudou. Atualize e tente de novo.'
    case 'validation':
      return 'Os dados foram recusados. Confira os campos (instantes não podem ser futuros nem anteriores ao permitido).'
    case 'not_found':
      return 'Pedido não encontrado.'
    case 'forbidden':
      return 'Você não tem permissão para esta operação.'
    case 'unavailable':
      return error.retryAfterSeconds === undefined
        ? 'Serviço indisponível. Tente de novo.'
        : `Muitas requisições. Tente de novo em ${error.retryAfterSeconds} s.`
    case 'network':
      return context === 'read'
        ? 'Não foi possível conectar ao servidor. Tente de novo.'
        : 'Não foi possível confirmar o resultado.'
    default:
      return 'Ocorreu um erro inesperado.'
  }
}

export const ORDER_NOTICES = {
  confirmed: 'Pedido confirmado.',
  cancelled: 'Pedido cancelado.',
  shipped: 'Pedido expedido.',
  event: 'Evento acrescentado.',
  uncertainUpdated: 'Não foi possível confirmar o resultado; o pedido foi atualizado.',
  uncertain: 'Não foi possível confirmar o resultado.',
} as const

const tooLong = (max: number) => `Use no máximo ${max} caracteres.`

export function filterFieldMessage(error: NonNullable<OrderFilterErrors[keyof OrderFilterErrors]>) {
  if (error === 'before_from') return 'A data final não pode ser anterior à inicial.'
  if (error === 'invalid_date') return 'Informe uma data válida.'
  return 'Informe um número inteiro a partir de 1.'
}

export function cancelFieldMessage(field: keyof CancelDraftErrors, error: string) {
  if (field === 'reason') return 'Escolha o motivo.'
  return error === 'required' ? 'Informe a observação.' : tooLong(NOTE_MAX_LENGTH)
}

export function shipFieldMessage(error: NonNullable<ShipDraftErrors[keyof ShipDraftErrors]>) {
  switch (error) {
    case 'too_long':
      return tooLong(CARRIER_MAX_LENGTH)
    case 'future':
      return 'O instante não pode ser futuro.'
    case 'before_confirmation':
      return 'A expedição não pode ser anterior à confirmação.'
    default:
      return 'Informe data e hora válidas.'
  }
}

export function eventFieldMessage(
  field: keyof EventDraftErrors,
  error: NonNullable<EventDraftErrors[keyof EventDraftErrors]>,
) {
  switch (error) {
    case 'required':
      return field === 'kind' ? 'Escolha o tipo.' : 'Informe quando aconteceu.'
    case 'future':
      return 'O instante não pode ser futuro.'
    case 'before_previous':
      return 'O instante não pode ser anterior ao do último evento.'
    case 'correction_required':
      return 'Informe a transportadora ou o código.'
    case 'too_long':
      return tooLong(field === 'description' ? DESCRIPTION_MAX_LENGTH : CARRIER_MAX_LENGTH)
    default:
      return 'Informe data e hora válidas.'
  }
}
