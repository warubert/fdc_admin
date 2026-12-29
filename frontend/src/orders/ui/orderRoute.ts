// Endereços da área de pedidos (contracts/ui-routes.md).
export const ORDERS_PATH = '/pedidos'

export function orderPath(orderId: string) {
  return `${ORDERS_PATH}/${encodeURIComponent(orderId)}`
}

export function customerOrdersPath(customerId: string) {
  return `${ORDERS_PATH}?cliente=${encodeURIComponent(customerId)}`
}
