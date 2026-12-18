import { MAX_LIST_OFFSET, pageOffset } from '../domain/listPagination'
import { VARIANT_PAGE_SIZE } from '../domain/productPagination'
import type { Variant, VariantInput } from '../domain/variant'
import { createVariantThunk, DISCARDED, settle } from './catalogThunk'

/** Página `page` das variantes do produto (ativas e arquivadas), na ordem do servidor. */
export const loadVariantPage = createVariantThunk<Variant[], { productId: string; page: number }>(
  'variants/loadPage',
  async ({ productId, page }, tools) => {
    const { extra, rejectWithValue } = tools
    const outcome = await settle(tools, () =>
      extra.variantGateway.list(
        productId,
        { limit: VARIANT_PAGE_SIZE, offset: pageOffset(page, VARIANT_PAGE_SIZE) },
        extra.requestScope.signal(),
      ),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return outcome.result.value
  },
)

/** Cria a variante; o conflito chega com `reason` quando o servidor o informa. */
export const createVariant = createVariantThunk<
  { id: string },
  { productId: string; input: VariantInput }
>('variants/create', async ({ productId, input }, tools) => {
  const { extra, rejectWithValue } = tools
  const outcome = await settle(tools, () => extra.variantGateway.create(productId, input))
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return outcome.result.value
})

/** Edita SKU e opções, sempre com o conjunto completo; nunca repete o envio. */
export const updateVariant = createVariantThunk<
  void,
  { productId: string; variantId: string; input: VariantInput }
>('variants/update', async ({ productId, variantId, input }, tools) => {
  const { extra, rejectWithValue } = tools
  const outcome = await settle(tools, () =>
    extra.variantGateway.update(productId, variantId, input),
  )
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
})

/** Arquiva a variante (irreversível no painel). */
export const archiveVariant = createVariantThunk<void, { variantId: string }>(
  'variants/archive',
  async ({ variantId }, tools) => {
    const { extra, rejectWithValue } = tools
    const outcome = await settle(tools, () => extra.variantGateway.archive(variantId))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  },
)

/** Tamanho da página usado para localizar uma variante (research.md R4; decisão D3). */
const LOCATE_PAGE_SIZE = 100

/**
 * Localiza a variante pelo id percorrendo a lista de variantes do produto, pois o contrato não
 * tem `GET` individual. Para quando a acha, quando a página vem incompleta ou no deslocamento
 * máximo; sem achar, rejeita com `not_found`.
 */
export const locateVariant = createVariantThunk<Variant, { productId: string; variantId: string }>(
  'variants/locate',
  async ({ productId, variantId }, tools) => {
    const { extra, rejectWithValue } = tools
    for (let offset = 0; offset <= MAX_LIST_OFFSET; offset += LOCATE_PAGE_SIZE) {
      const outcome = await settle(tools, () =>
        extra.variantGateway.list(
          productId,
          { limit: LOCATE_PAGE_SIZE, offset },
          extra.requestScope.signal(),
        ),
      )
      if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
      if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
      const found = outcome.result.value.find((item) => item.id === variantId)
      if (found) return found
      if (outcome.result.value.length < LOCATE_PAGE_SIZE) break
    }
    return rejectWithValue({ kind: 'not_found' }, { discarded: false })
  },
)
