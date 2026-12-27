import type { MaterialDeps } from '../../materials/application/ports'
import type { CostMaterialOption, VariantCostInput, VariantCosts } from '../domain/variantCosts'
import { catalogThunkCreator, DISCARDED, settle } from './catalogThunk'
import type { VariantCostDeps } from './ports'

const createVariantCostThunk = catalogThunkCreator<VariantCostDeps>()
const createCostMaterialThunk = catalogThunkCreator<MaterialDeps>()

/** Itens por consulta ao montar a lista de materiais da ficha (máximo do contrato). */
export const COST_MATERIALS_PAGE_SIZE = 100
/** Consultas no máximo: teto de 1.000 materiais ativos. */
export const COST_MATERIALS_MAX_PAGES = 10

/** Ficha e custo calculado pelo servidor; o cliente não calcula nada. */
export const loadVariantCosts = createVariantCostThunk<VariantCosts, { variantId: string }>(
  'variantCosts/load',
  async ({ variantId }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle(tools, () =>
      extra.variantCostGateway.get(variantId, extra.requestScope.signal()),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(outcome.result.value)
  },
)

/** Substitui a ficha inteira; nunca repete o envio. */
export const saveVariantCosts = createVariantCostThunk<
  void,
  { variantId: string; input: VariantCostInput }
>('variantCosts/save', async ({ variantId, input }, tools) => {
  const { extra, rejectWithValue, fulfillWithValue } = tools
  const outcome = await settle(tools, () => extra.variantCostGateway.save(variantId, input))
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return fulfillWithValue(undefined)
})

/**
 * Materiais ativos para incluir na ficha: percorre páginas de 100 até uma página incompleta ou
 * até o teto (`truncated` quando a última veio completa). Exige `materials.read`.
 */
export const loadCostMaterialOptions = createCostMaterialThunk<
  { items: CostMaterialOption[]; truncated: boolean },
  void
>('variantCosts/loadMaterials', async (_, tools) => {
  const { extra, rejectWithValue, fulfillWithValue } = tools
  const items: CostMaterialOption[] = []
  for (let page = 0; page < COST_MATERIALS_MAX_PAGES; page += 1) {
    const outcome = await settle(tools, () =>
      extra.materialGateway.list(
        {
          limit: COST_MATERIALS_PAGE_SIZE,
          offset: page * COST_MATERIALS_PAGE_SIZE,
          status: 'active',
        },
        extra.requestScope.signal(),
      ),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    const pageItems = outcome.result.value
    items.push(
      ...pageItems.map((item) => ({ id: item.id, name: item.name, baseUnit: item.baseUnit })),
    )
    if (pageItems.length < COST_MATERIALS_PAGE_SIZE) {
      return fulfillWithValue({ items, truncated: false })
    }
  }
  return fulfillWithValue({ items, truncated: true })
})
