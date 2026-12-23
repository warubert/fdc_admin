import type { ReportPage } from '../../shared/domain/reportPagination'
import type { OutputReportQuery, OutputReportRow } from '../domain/outputReport'
import type { ProductionDeps } from './ports'
import { productionThunks } from './productionThunk'

const createReportThunk = productionThunks<ProductionDeps>()

export const loadOutputReport = createReportThunk<ReportPage<OutputReportRow>, OutputReportQuery>(
  'production/reports/output',
  (query, extra) => extra.outputReportGateway.listOutputReport(query, extra.requestScope.signal()),
)
