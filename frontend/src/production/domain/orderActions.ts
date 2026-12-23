// Ações permitidas por estado (research R13, ADR-023). Orientam a interface; o backend decide.
import type { OperationAction, OperationStatus, OrderStatus } from './productionOrder'

export type OrderAction =
  | 'edit'
  | 'refresh'
  | 'plan'
  | 'release'
  | 'cancel'
  | 'start'
  | 'pause'
  | 'resume'
  | 'complete'
  | 'close'
  | 'record'
  | 'reverse'

const ORDER_ACTIONS: Record<OrderStatus, readonly OrderAction[]> = {
  draft: ['edit', 'refresh', 'plan', 'cancel'],
  planned: ['release', 'cancel'],
  released: ['start', 'cancel'],
  in_progress: ['pause', 'complete', 'record', 'reverse'],
  paused: ['resume'],
  completed: ['close'],
  closed: [],
  cancelled: [],
}

export const orderActions = (status: OrderStatus): readonly OrderAction[] => ORDER_ACTIONS[status]

const OPERATION_ACTIONS: Record<OperationStatus, readonly OperationAction[]> = {
  pending: ['start'],
  in_progress: ['pause', 'complete'],
  paused: ['resume'],
  completed: [],
}

/** Ações de operação só com a ordem em produção. */
export const operationActions = (
  orderStatus: OrderStatus,
  operationStatus: OperationStatus,
): readonly OperationAction[] =>
  orderStatus === 'in_progress' ? OPERATION_ACTIONS[operationStatus] : []

/** A disponibilidade existe da planejada em diante, exceto cancelada. */
export const canQueryAvailability = (status: OrderStatus): boolean =>
  status !== 'draft' && status !== 'cancelled'
