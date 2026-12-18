import type { RequestScope } from '../../identity/application/ports'
import type { PageRequest, Result } from '../../catalog/application/ports'
import type { MovementRequest, StockBalance, StockMovement } from '../domain/stock'

export type { PageRequest, Result } from '../../catalog/application/ports'

/** Porta para a API de estoque (contracts/stock-gateway.md); nunca lança. */
export interface StockGateway {
  getBalance(variantId: string, signal?: AbortSignal): Promise<Result<StockBalance>>
  /** Movimentos da variante, do mais recente ao mais antigo. */
  listMovements(
    variantId: string,
    page: PageRequest,
    signal?: AbortSignal,
  ): Promise<Result<StockMovement[]>>
  /** Registra o movimento com a chave de idempotência da intenção; nunca é repetido sozinho. */
  record(
    variantId: string,
    request: MovementRequest,
    idempotencyKey: string,
  ): Promise<Result<StockMovement>>
}

export interface InventoryDeps {
  stockGateway: StockGateway
  /** O mesmo escopo da identidade: abortado na troca de loja e no fim da sessão. */
  requestScope: RequestScope
  /** Gera a chave de idempotência de uma nova intenção de movimento (UUID). */
  newIdempotencyKey: () => string
}
