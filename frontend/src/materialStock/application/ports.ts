import type { RequestScope } from '../../identity/application/ports'
import type { PageRequest, Result } from '../../catalog/application/ports'
import type {
  MaterialAvailability,
  MaterialBalance,
  MaterialMovement,
  MaterialMovementRequest,
} from '../domain/materialStock'

export type { PageRequest, Result } from '../../catalog/application/ports'

/** Porta para a API de estoque de materiais (contracts/material-stock-gateway.md); nunca lança. */
export interface MaterialStockGateway {
  getBalance(materialId: string, signal?: AbortSignal): Promise<Result<MaterialBalance>>
  /** Movimentos do material, do mais recente ao mais antigo. */
  listMovements(
    materialId: string,
    page: PageRequest,
    signal?: AbortSignal,
  ): Promise<Result<MaterialMovement[]>>
  /** Registra o movimento com a chave de idempotência da intenção; nunca é repetido sozinho. */
  record(
    materialId: string,
    request: MaterialMovementRequest,
    idempotencyKey: string,
  ): Promise<Result<MaterialMovement>>
  getAvailability(materialId: string, signal?: AbortSignal): Promise<Result<MaterialAvailability>>
}

export interface MaterialStockDeps {
  materialStockGateway: MaterialStockGateway
  /** O mesmo escopo da identidade: abortado na troca de loja e no fim da sessão. */
  requestScope: RequestScope
  /** Gera a chave de idempotência de uma nova intenção de movimento (UUID). */
  newIdempotencyKey: () => string
}
