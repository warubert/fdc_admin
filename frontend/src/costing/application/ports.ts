import type { PageRequest } from '../../catalog/application/ports'
import type { RequestScope } from '../../identity/application/ports'
import type { ReportPage } from '../../shared/domain/reportPagination'
import type { ActualCost, Variance } from '../domain/actualCost'
import type {
  CostReportQuery,
  OrderCostReportRow,
  VariantCostReportRow,
} from '../domain/costReports'
import type {
  EffectiveOverheadRate,
  OverheadRate,
  OverheadRateRequest,
} from '../domain/overheadRate'
import type {
  ProductCostSummary,
  StandardCost,
  StandardCostSummary,
  VariantCost,
} from '../domain/variantCost'
import type { CostingResult as Result } from '../infrastructure/costingHttp'

export type { PageRequest, Result }

/**
 * Porta de custo da variante (contracts/costing-gateway.md); nunca lança. Consultas recebem
 * `signal`; escritas nunca são repetidas pelo gateway.
 */
export interface VariantCostGateway {
  getVariantCost(variantId: string, signal?: AbortSignal): Promise<Result<VariantCost>>
  /** Mais recentes primeiro. */
  listStandardCosts(
    variantId: string,
    page: PageRequest,
    signal?: AbortSignal,
  ): Promise<Result<StandardCostSummary[]>>
  /** `POST` sem corpo; a mesma chave nunca fixa dois padrões. */
  fixStandardCost(variantId: string, idempotencyKey: string): Promise<Result<StandardCost>>
  getStandardCost(standardCostId: string, signal?: AbortSignal): Promise<Result<StandardCost>>
  getProductCostSummary(
    productId: string,
    signal?: AbortSignal,
  ): Promise<Result<ProductCostSummary>>
}

/** Porta da taxa de overhead; nunca lança. */
export interface OverheadRateGateway {
  /** Ordem crescente de início; inclui canceladas. */
  listOverheadRates(page: PageRequest, signal?: AbortSignal): Promise<Result<OverheadRate[]>>
  getEffectiveOverheadRate(signal?: AbortSignal): Promise<Result<EffectiveOverheadRate>>
  createOverheadRate(
    idempotencyKey: string,
    request: OverheadRateRequest,
  ): Promise<Result<OverheadRate>>
  /** Sem corpo e sem chave de idempotência. */
  cancelOverheadRate(rateId: string): Promise<Result<OverheadRate>>
}

/** Custo real, variação e relatórios de custo (contracts/report-gateways.md); só consultas. */
export interface ActualCostGateway {
  getActualCost(orderId: string, signal?: AbortSignal): Promise<Result<ActualCost>>
  getVariance(orderId: string, signal?: AbortSignal): Promise<Result<Variance>>
  listOrderCostReport(
    query: CostReportQuery,
    signal?: AbortSignal,
  ): Promise<Result<ReportPage<OrderCostReportRow>>>
  /** Ignora `query.variantId`: o contrato não tem o filtro. */
  listVariantCostReport(
    query: CostReportQuery,
    signal?: AbortSignal,
  ): Promise<Result<ReportPage<VariantCostReportRow>>>
}

export interface CostingDeps {
  actualCostGateway: ActualCostGateway
  variantCostGateway: VariantCostGateway
  overheadRateGateway: OverheadRateGateway
  /** O mesmo escopo da identidade: abortado na troca de loja e no fim da sessão. */
  requestScope: RequestScope
  newIdempotencyKey: () => string
}
