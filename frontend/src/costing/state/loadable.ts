import type { CostingError } from '../domain/costingError'

/** Estado de uma consulta: `requestId` identifica a última requisição e descarta as obsoletas. */
export interface Loadable<T> {
  status: 'idle' | 'loading' | 'ready' | 'failed'
  value?: T
  error?: CostingError
  requestId?: string
}

/** Página já carregada de uma lista (`hasNext` = a página veio cheia). */
export interface LoadedPage<T> {
  page: number
  items: T[]
  hasNext: boolean
}
