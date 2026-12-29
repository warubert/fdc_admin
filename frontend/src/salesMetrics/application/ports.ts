import type { Clock, RequestScope } from '../../identity/application/ports'
import type { MetricsQuery } from '../domain/metricsQuery'
import type { SalesMetrics, SalesMetricsError } from '../domain/salesMetrics'

export type Result<T, E = SalesMetricsError> = { ok: true; value: T } | { ok: false; error: E }

/** Porta dos indicadores; nunca lança exceções para respostas HTTP ou rede. */
export interface SalesMetricsGateway {
  getSalesMetrics(query: MetricsQuery, signal?: AbortSignal): Promise<Result<SalesMetrics>>
}

export interface SalesMetricsDeps {
  salesMetricsGateway: SalesMetricsGateway
  requestScope: RequestScope
  clock: Clock
}
