import type { Order } from '../domain/productionOrder'

export interface EmployeeOption {
  id: string
  name: string
}

export const startedOperations = (order: Order) =>
  order.operations.filter((operation) => operation.status === 'in_progress')

export const operationOptions = (order: Order) =>
  startedOperations(order).map((operation) => ({
    value: operation.id,
    label: `${operation.sequence}. ${operation.name}`,
  }))
