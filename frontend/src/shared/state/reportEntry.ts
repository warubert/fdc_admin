// Estado de uma consulta de relatório, comum a `costReports` e `outputReports`: a resposta só
// vale para o `requestId` e a chave de consulta atuais.
import type { ReportPage } from '../domain/reportPagination'

export interface ReportEntry<T, E> {
  status: 'idle' | 'loading' | 'ready' | 'failed'
  queryKey?: string
  value?: ReportPage<T>
  error?: E
  requestId?: string
}

export function startReport<T, E>(
  entry: ReportEntry<T, E>,
  requestId: string,
  queryKey: string,
): void {
  if (entry.queryKey !== queryKey) delete entry.value
  delete entry.error
  entry.status = 'loading'
  entry.requestId = requestId
  entry.queryKey = queryKey
}

const current = <T, E>(entry: ReportEntry<T, E>, requestId: string, queryKey: string) =>
  entry.requestId === requestId && entry.queryKey === queryKey

export function finishReport<T, E>(
  entry: ReportEntry<T, E>,
  requestId: string,
  queryKey: string,
  value: ReportPage<T>,
): void {
  if (!current(entry, requestId, queryKey)) return
  entry.status = 'ready'
  entry.value = value
}

export function failReport<T, E>(
  entry: ReportEntry<T, E>,
  requestId: string,
  queryKey: string,
  error: E,
): void {
  if (!current(entry, requestId, queryKey)) return
  entry.status = 'failed'
  entry.error = error
  delete entry.value
}
