import type { PageRequest } from '../../catalog/application/ports'
import type { RequestScope } from '../../identity/application/ports'
import type { ReportPage } from '../../shared/domain/reportPagination'
import type { OutputReportQuery, OutputReportRow } from '../domain/outputReport'
import type {
  CreateOrderRequest,
  OperationAction,
  Order,
  OrderAvailability,
  OrderListQuery,
  OrderSummary,
  UpdateOrderRequest,
} from '../domain/productionOrder'
import type {
  MaterialUsageLine,
  ProductionOutput,
  ProductionRecord,
  RecordKind,
  RecordRequestByKind,
} from '../domain/productionRecord'
import type { ProductionResult as Result } from '../infrastructure/productionHttp'

export type { PageRequest, Result }

/**
 * Porta de produção (contracts/production-gateway.md); nunca lança. Consultas recebem `signal`;
 * escritas nunca são repetidas pelo gateway.
 */
export interface ProductionGateway {
  listOrders(query: OrderListQuery, signal?: AbortSignal): Promise<Result<OrderSummary[]>>
  getOrder(id: string, signal?: AbortSignal): Promise<Result<Order>>
  /** `Idempotency-Key` só aqui, nos apontamentos, nas entregas e nos estornos. */
  createOrder(key: string, request: CreateOrderRequest): Promise<Result<Order>>
  updateOrder(id: string, request: UpdateOrderRequest): Promise<Result<Order>>
  refreshSpecification(id: string, revision: number): Promise<Result<Order>>
  planOrder(id: string, revision: number): Promise<Result<Order>>
  getAvailability(id: string, signal?: AbortSignal): Promise<Result<OrderAvailability>>
  releaseOrder(id: string): Promise<Result<Order>>
  cancelOrder(id: string, reason: string): Promise<Result<Order>>
  startOrder(id: string): Promise<Result<Order>>
  pauseOrder(id: string, reason: string): Promise<Result<Order>>
  resumeOrder(id: string): Promise<Result<Order>>
  /** A ordem é recarregada depois; o gateway devolve só o sucesso. */
  operationTransition(
    id: string,
    operationId: string,
    action: OperationAction,
  ): Promise<Result<void>>
  /** Mais antigos primeiro. */
  listRecords(
    id: string,
    kind: RecordKind,
    page: PageRequest,
    signal?: AbortSignal,
  ): Promise<Result<ProductionRecord[]>>
  createRecord<K extends RecordKind>(
    id: string,
    kind: K,
    key: string,
    request: RecordRequestByKind[K],
  ): Promise<Result<ProductionRecord>>
  reverseRecord(
    id: string,
    kind: RecordKind,
    entryId: string,
    key: string,
    reason: string,
  ): Promise<Result<ProductionRecord>>
  getMaterialUsage(id: string, signal?: AbortSignal): Promise<Result<MaterialUsageLine[]>>
  listOutputs(
    id: string,
    page: PageRequest,
    signal?: AbortSignal,
  ): Promise<Result<{ items: ProductionOutput[]; total: number }>>
  createOutput(id: string, key: string, quantity: number): Promise<Result<ProductionOutput>>
  reverseOutput(
    id: string,
    entryId: string,
    key: string,
    reason: string,
  ): Promise<Result<ProductionOutput>>
  /** Corpo `{ reason }` ou `{}`. */
  completeOrder(id: string, reason?: string): Promise<Result<Order>>
  /** Corpo `{ note }` ou `{}`. */
  closeOrder(id: string, note?: string): Promise<Result<Order>>
}

/** Relatório de produção por dia e variante (contracts/report-gateways.md). */
export interface OutputReportGateway {
  listOutputReport(
    query: OutputReportQuery,
    signal?: AbortSignal,
  ): Promise<Result<ReportPage<OutputReportRow>>>
}

export interface ProductionDeps {
  outputReportGateway: OutputReportGateway
  productionGateway: ProductionGateway
  /** O mesmo escopo da identidade: abortado na troca de loja e no fim da sessão. */
  requestScope: RequestScope
  newIdempotencyKey: () => string
}
