import { gatewayThunks } from '../../shared/application/gatewayThunk'
import { storeDate, STORE_TIME_ZONE } from '../../shared/domain/storeTime'
import type { MetricsQuery } from '../domain/metricsQuery'
import type { SalesMetrics, SalesMetricsError } from '../domain/salesMetrics'
import type { SalesMetricsDeps } from './ports'

const thunk = gatewayThunks<SalesMetricsDeps, SalesMetricsError>()

/** Leitura com o sinal do escopo de requisições; nunca repetida automaticamente. */
export const loadSalesMetrics = thunk<SalesMetrics, MetricsQuery>(
  'salesMetrics/load',
  (extra, query) => extra.salesMetricsGateway.getSalesMetrics(query, extra.requestScope.signal()),
)

/** "Hoje" na loja (research R4), pelo relógio do store. */
export const readStoreToday =
  () =>
  (_dispatch: unknown, _getState: unknown, { clock }: Pick<SalesMetricsDeps, 'clock'>) =>
    storeDate(clock.now(), STORE_TIME_ZONE)
