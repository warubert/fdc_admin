import type { PageRequest } from '../../catalog/application/ports'
import type { RequestScope } from '../../identity/application/ports'
import type {
  ItemValuation,
  OpeningValuationRequest,
  RevaluationRequest,
  ValuationEntry,
  ValuationItemKind,
  ValuationList,
  ValuationListQuery,
} from '../domain/valuation'
import type { ValuationResult as Result } from '../infrastructure/valuationHttp'

export type { PageRequest, Result }

/**
 * Porta da API de valorização do estoque (contracts/valuation-gateway.md); nunca lança.
 * Consultas recebem `signal`; escritas nunca são repetidas pelo gateway.
 */
export interface ValuationGateway {
  /** Itens valorizados da loja e totais gerais; parâmetros ausentes são omitidos. */
  listValuation(query: ValuationListQuery, signal?: AbortSignal): Promise<Result<ValuationList>>
  getItemValuation(
    kind: ValuationItemKind,
    itemId: string,
    signal?: AbortSignal,
  ): Promise<Result<ItemValuation>>
  /** Histórico valorizado do item, do mais recente ao mais antigo. */
  listValuationEntries(
    kind: ValuationItemKind,
    itemId: string,
    page: PageRequest,
    signal?: AbortSignal,
  ): Promise<Result<ValuationEntry[]>>
  /** `Idempotency-Key` identifica a intenção; `201` ou `200` (repetição) são sucesso. */
  openingValuation(
    kind: ValuationItemKind,
    itemId: string,
    idempotencyKey: string,
    request: OpeningValuationRequest,
  ): Promise<Result<ValuationEntry>>
  revalue(
    kind: ValuationItemKind,
    itemId: string,
    idempotencyKey: string,
    request: RevaluationRequest,
  ): Promise<Result<ValuationEntry>>
}

export interface ValuationDeps {
  valuationGateway: ValuationGateway
  /** O mesmo escopo da identidade: abortado na troca de loja e no fim da sessão. */
  requestScope: RequestScope
  newIdempotencyKey: () => string
}
