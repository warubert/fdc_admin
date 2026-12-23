import type { ReportPage } from '../../shared/domain/reportPagination'
import type {
  CostReportQuery,
  OrderCostReportRow,
  VariantCostReportRow,
} from '../domain/costReports'
import { costingThunks } from './costingThunk'
import type { CostingDeps } from './ports'

const createReportThunk = costingThunks<CostingDeps>()

export const loadOrderCostReport = createReportThunk<
  ReportPage<OrderCostReportRow>,
  CostReportQuery
>('costing/reports/orders', (query, extra) =>
  extra.actualCostGateway.listOrderCostReport(query, extra.requestScope.signal()),
)

export const loadVariantCostReport = createReportThunk<
  ReportPage<VariantCostReportRow>,
  CostReportQuery
>('costing/reports/variants', (query, extra) =>
  extra.actualCostGateway.listVariantCostReport(query, extra.requestScope.signal()),
)
