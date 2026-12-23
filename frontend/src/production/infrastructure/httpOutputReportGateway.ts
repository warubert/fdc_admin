import { createAuthorizedClient } from '../../api/client'
import type { paths as ProductionPaths } from '../../api/generated/production'
import type { CredentialStore } from '../../identity/application/ports'
import { REPORT_PAGE_SIZE, reportOffset } from '../../shared/domain/reportPagination'
import type { OutputReportGateway } from '../application/ports'
import { toOutputReportPage } from './outputReportDto'
import { attempt, productionErrorFrom, unexpected } from './productionHttp'

export interface HttpOutputReportGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

const OUTPUT = '/api/v1/admin/production/reports/output'

/** Gateway do relatório de produção sobre o cliente tipado autenticado. Nada é registrado. */
export function createHttpOutputReportGateway(
  options: HttpOutputReportGatewayOptions,
): OutputReportGateway {
  const client = createAuthorizedClient<ProductionPaths>(options)
  return {
    listOutputReport: ({ from, to, variantId, page }, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(OUTPUT, {
          params: {
            query: {
              from,
              to,
              ...(variantId ? { variant_id: variantId } : {}),
              limit: REPORT_PAGE_SIZE,
              offset: reportOffset(page),
            },
          },
          signal,
        })
        if (response.status !== 200) {
          return productionErrorFrom(response, error, 'listOutputReport')
        }
        const value = toOutputReportPage(data as unknown)
        return value ? { ok: true as const, value } : unexpected()
      }),
  }
}
