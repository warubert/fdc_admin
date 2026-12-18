import { catalogThunkCreator, DISCARDED, settle } from '../../catalog/application/catalogThunk'
import type { Amount, VariantPrice } from '../domain/price'
import type { PricingDeps } from './ports'

const createPricingThunk = catalogThunkCreator<PricingDeps>()

/**
 * Preço vigente da variante; `null` = sem preço (o `404` da consulta é convertido aqui, research
 * R4). Os demais erros rejeitam e viram falha da linha.
 */
export const loadVariantPrice = createPricingThunk<VariantPrice | null, { variantId: string }>(
  'prices/load',
  async ({ variantId }, tools) => {
    const { extra, rejectWithValue } = tools
    const outcome = await settle(tools, () =>
      extra.priceGateway.get(variantId, extra.requestScope.signal()),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    const { result } = outcome
    if (result.ok) return result.value
    if (result.error.kind === 'not_found') return null
    return rejectWithValue(result.error, { discarded: false })
  },
)

/** Define ou altera o preço; nunca repete o envio, mesmo com resultado incerto. */
export const setVariantPrice = createPricingThunk<void, { variantId: string; amount: Amount }>(
  'prices/set',
  async ({ variantId, amount }, tools) => {
    const { extra, rejectWithValue } = tools
    const outcome = await settle(tools, () => extra.priceGateway.set(variantId, amount))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  },
)
