import type { Conversion } from '../domain/conversion'
import type {
  Material,
  MaterialCreateInput,
  MaterialDetails,
  MaterialStatus,
  MaterialUpdateInput,
} from '../domain/material'
import { MATERIAL_PAGE_SIZE, materialPageOffset } from '../domain/materialsPagination'
import type { Unit, UnitCode } from '../domain/unit'
import type { UnitCost } from '../domain/unitCost'
import { createMaterialThunk, DISCARDED, settle } from './materialsThunk'

// Consultas usam o sinal do escopo de requisições; mutações não recebem sinal e nunca são
// repetidas.

export const loadMaterialUnits = createMaterialThunk<Unit[], void>(
  'materials/loadUnits',
  async (_, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle(tools, () =>
      extra.materialGateway.listUnits(extra.requestScope.signal()),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(outcome.result.value)
  },
)

/** Página `page` da lista, filtrada pelo estado (ou todos), na ordem do servidor. */
export const loadMaterialPage = createMaterialThunk<
  Material[],
  { page: number; status: MaterialStatus | null }
>('materials/loadPage', async ({ page, status }, tools) => {
  const { extra, rejectWithValue, fulfillWithValue } = tools
  const outcome = await settle(tools, () =>
    extra.materialGateway.list(
      { limit: MATERIAL_PAGE_SIZE, offset: materialPageOffset(page), status },
      extra.requestScope.signal(),
    ),
  )
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return fulfillWithValue(outcome.result.value)
})

export const loadMaterial = createMaterialThunk<MaterialDetails, { id: string }>(
  'materials/load',
  async ({ id }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle(tools, () =>
      extra.materialGateway.get(id, extra.requestScope.signal()),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(outcome.result.value)
  },
)

export const createMaterial = createMaterialThunk<MaterialDetails, MaterialCreateInput>(
  'materials/create',
  async (input, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle(tools, () => extra.materialGateway.create(input))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(outcome.result.value)
  },
)

export const updateMaterial = createMaterialThunk<
  MaterialDetails,
  { id: string; input: MaterialUpdateInput }
>('materials/update', async ({ id, input }, tools) => {
  const { extra, rejectWithValue, fulfillWithValue } = tools
  const outcome = await settle(tools, () => extra.materialGateway.update(id, input))
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return fulfillWithValue(outcome.result.value)
})

export const changeMaterialStatus = createMaterialThunk<
  MaterialDetails,
  { id: string; status: MaterialStatus }
>('materials/changeStatus', async ({ id, status }, tools) => {
  const { extra, rejectWithValue, fulfillWithValue } = tools
  const outcome = await settle(tools, () => extra.materialGateway.setStatus(id, status))
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return fulfillWithValue(outcome.result.value)
})

/** Habilita a unidade enviando só o código; o fator vem do servidor. */
export const enableConversion = createMaterialThunk<Conversion, { id: string; unitCode: UnitCode }>(
  'materials/enableConversion',
  async ({ id, unitCode }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle(tools, () => extra.materialGateway.addConversion(id, unitCode))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(outcome.result.value)
  },
)

export const removeConversion = createMaterialThunk<void, { id: string; unitCode: UnitCode }>(
  'materials/removeConversion',
  async ({ id, unitCode }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle(tools, () => extra.materialGateway.removeConversion(id, unitCode))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(undefined)
  },
)

/** Grava ou limpa o custo unitário; a resposta não tem corpo, a página recarrega o material. */
export const setMaterialUnitCost = createMaterialThunk<
  void,
  { id: string; unitCost: UnitCost | null }
>('materials/setUnitCost', async ({ id, unitCost }, tools) => {
  const { extra, rejectWithValue, fulfillWithValue } = tools
  const outcome = await settle(tools, () => extra.materialGateway.setUnitCost(id, unitCost))
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return fulfillWithValue(undefined)
})
