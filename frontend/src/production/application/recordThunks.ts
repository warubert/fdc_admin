import { pageOffset } from '../../catalog/domain/listPagination'
import { RECORDS_PAGE_SIZE } from '../domain/productionPagination'
import type { ProductionOutput, ProductionRecord, RecordKind } from '../domain/productionRecord'
import type { ProductionDeps } from './ports'
import type { RecordRequest } from '../domain/productionRecord'
import {
  createProductionThunk,
  loadAvailability,
  loadMaterialUsage,
  loadOrder,
  write,
} from './orderThunks'
import type { AfterTools, Outcome } from './productionThunk'

export interface LoadRecordsArg {
  orderId: string
  kind: RecordKind
  page: number
}

/** Página de apontamentos de um tipo (mais antigos primeiro). */
export const loadRecords = createProductionThunk<ProductionRecord[], LoadRecordsArg>(
  'production/records/loadPage',
  ({ orderId, kind, page }, extra) =>
    extra.productionGateway.listRecords(
      orderId,
      kind,
      { limit: RECORDS_PAGE_SIZE, offset: pageOffset(page, RECORDS_PAGE_SIZE) },
      extra.requestScope.signal(),
    ),
)

export const loadOutputs = createProductionThunk<
  { items: ProductionOutput[]; total: number },
  { orderId: string; page: number }
>('production/outputs/loadPage', ({ orderId, page }, extra) =>
  extra.productionGateway.listOutputs(
    orderId,
    { limit: RECORDS_PAGE_SIZE, offset: pageOffset(page, RECORDS_PAGE_SIZE) },
    extra.requestScope.signal(),
  ),
)

type Tools = AfterTools<ProductionDeps>

/**
 * Recarga depois de um apontamento ou estorno: a ordem sempre que a escrita foi aceita ou
 * recusada por `409` (estado da ordem); a lista visível; o uso de materiais para consumo e perda;
 * a disponibilidade quando faltou material. Falha de rede ou resposta inesperada não recarrega.
 */
async function reloadRecords(
  arg: { id: string; kind: RecordKind; page: number },
  outcome: Outcome<unknown>,
  { dispatch }: Tools,
) {
  const reloads: Promise<unknown>[] = []
  const conflict = !outcome.ok && outcome.error.kind === 'conflict'
  if (outcome.ok || conflict) {
    reloads.push(dispatch(loadOrder({ id: arg.id })))
    reloads.push(dispatch(loadRecords({ orderId: arg.id, kind: arg.kind, page: arg.page })))
    if (arg.kind === 'consumption' || arg.kind === 'loss') {
      reloads.push(dispatch(loadMaterialUsage({ id: arg.id })))
    }
    if (!outcome.ok && outcome.error.code === 'insufficient_availability') {
      reloads.push(dispatch(loadAvailability({ id: arg.id })))
    }
  }
  await Promise.all(reloads)
}

/** Um apontamento por chamada, com a chave da intenção; nunca repetido automaticamente. */
export const recordEntry = createProductionThunk<
  ProductionRecord,
  { id: string; kind: RecordKind; key: string; request: RecordRequest; page: number }
>(
  'production/records/create',
  ({ id, kind, key, request }, extra) =>
    extra.productionGateway.createRecord(id, kind, key, request as never),
  reloadRecords,
)

export const reverseEntry = createProductionThunk<
  ProductionRecord,
  { id: string; kind: RecordKind; entryId: string; key: string; reason: string; page: number }
>(
  'production/records/reverse',
  ({ id, kind, entryId, key, reason }, extra) =>
    extra.productionGateway.reverseRecord(id, kind, entryId, key, reason),
  reloadRecords,
)

async function reloadOutputs(
  arg: { id: string; page: number },
  outcome: Outcome<unknown>,
  { dispatch }: Tools,
) {
  const conflict = !outcome.ok && outcome.error.kind === 'conflict'
  if (!outcome.ok && !conflict) return
  await Promise.all([
    dispatch(loadOrder({ id: arg.id })),
    dispatch(loadOutputs({ orderId: arg.id, page: arg.page })),
  ])
}

export const recordOutput = createProductionThunk<
  ProductionOutput,
  { id: string; key: string; quantity: number; page: number }
>(
  'production/outputs/create',
  ({ id, key, quantity }, extra) => extra.productionGateway.createOutput(id, key, quantity),
  reloadOutputs,
)

export const reverseOutput = createProductionThunk<
  ProductionOutput,
  { id: string; entryId: string; key: string; reason: string; page: number }
>(
  'production/outputs/reverse',
  ({ id, entryId, key, reason }, extra) =>
    extra.productionGateway.reverseOutput(id, entryId, key, reason),
  reloadOutputs,
)

/** Concluir (motivo só quando faltam peças) e encerrar (nota opcional): sem chave de idempotência. */
export const completeOrder = write<{ id: string; reason: string | null }>(
  'complete',
  ({ id, reason }, extra) => extra.productionGateway.completeOrder(id, reason ?? undefined),
)
export const closeOrder = write<{ id: string; note: string | null }>(
  'close',
  ({ id, note }, extra) => extra.productionGateway.closeOrder(id, note ?? undefined),
)
