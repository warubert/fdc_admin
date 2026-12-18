import { catalogThunkCreator, DISCARDED, settle } from '../../catalog/application/catalogThunk'
import { pageOffset } from '../../catalog/domain/listPagination'
import type {
  MaterialAvailability,
  MaterialBalance,
  MaterialMovement,
  MaterialMovementRequest,
} from '../domain/materialStock'
import type { MaterialStockDeps } from './ports'

const createMaterialStockThunk = catalogThunkCreator<MaterialStockDeps>()

/** Movimentos por página do histórico (research R8). */
export const MOVEMENTS_PAGE_SIZE = 25

/** Saldo do material na unidade-base; qualquer erro rejeita e vira falha do saldo. */
export const loadMaterialBalance = createMaterialStockThunk<
  MaterialBalance,
  { materialId: string }
>('materialStock/loadBalance', async ({ materialId }, tools) => {
  const { extra, rejectWithValue } = tools
  const outcome = await settle(tools, () =>
    extra.materialStockGateway.getBalance(materialId, extra.requestScope.signal()),
  )
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return outcome.result.value
})

/** Página `page` (base 1) do histórico, do mais recente ao mais antigo. */
export const loadMaterialMovements = createMaterialStockThunk<
  MaterialMovement[],
  { materialId: string; page: number }
>('materialStock/loadMovements', async ({ materialId, page }, tools) => {
  const { extra, rejectWithValue } = tools
  const outcome = await settle(tools, () =>
    extra.materialStockGateway.listMovements(
      materialId,
      { limit: MOVEMENTS_PAGE_SIZE, offset: pageOffset(page, MOVEMENTS_PAGE_SIZE) },
      extra.requestScope.signal(),
    ),
  )
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return outcome.result.value
})

/** Disponibilidade (físico, reservado e disponível) e reservas ativas. */
export const loadMaterialAvailability = createMaterialStockThunk<
  MaterialAvailability,
  { materialId: string }
>('materialStock/loadAvailability', async ({ materialId }, tools) => {
  const { extra, rejectWithValue } = tools
  const outcome = await settle(tools, () =>
    extra.materialStockGateway.getAvailability(materialId, extra.requestScope.signal()),
  )
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return outcome.result.value
})

/** Registra o movimento com a chave da intenção; nunca repete o envio, mesmo incerto. */
export const recordMaterialMovement = createMaterialStockThunk<
  MaterialMovement,
  { materialId: string; request: MaterialMovementRequest; idempotencyKey: string }
>('materialStock/record', async ({ materialId, request, idempotencyKey }, tools) => {
  const { extra, rejectWithValue } = tools
  const outcome = await settle(tools, () =>
    extra.materialStockGateway.record(materialId, request, idempotencyKey),
  )
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return outcome.result.value
})
