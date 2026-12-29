import { catalogThunkCreator, settle } from '../../catalog/application/catalogThunk'
import { pageOffset } from '../../catalog/domain/listPagination'
import {
  PUBLISHED_PAGE_SIZE,
  type ProductPublication,
  type StorefrontError,
} from '../domain/publication'
import type { PublishedPage, StorefrontDeps } from './ports'

// As consultas usam o sinal do escopo de requisições; mutações não recebem sinal e nunca são
// repetidas.

const createStorefrontThunk = catalogThunkCreator<StorefrontDeps, StorefrontError>()

const DISCARDED: StorefrontError = { kind: 'unexpected' }

export const loadPublication = createStorefrontThunk<ProductPublication, { productId: string }>(
  'storefront/loadPublication',
  async ({ productId }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle<ProductPublication, StorefrontError>(tools, () =>
      extra.storefrontGateway.getPublication(productId, extra.requestScope.signal()),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(outcome.result.value)
  },
)

export const publishProduct = createStorefrontThunk<ProductPublication, { productId: string }>(
  'storefront/publish',
  async ({ productId }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle<ProductPublication, StorefrontError>(tools, () =>
      extra.storefrontGateway.publish(productId),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(outcome.result.value)
  },
)

export const unpublishProduct = createStorefrontThunk<ProductPublication, { productId: string }>(
  'storefront/unpublish',
  async ({ productId }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle<ProductPublication, StorefrontError>(tools, () =>
      extra.storefrontGateway.unpublish(productId),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(outcome.result.value)
  },
)

export const loadPublishedProducts = createStorefrontThunk<PublishedPage, { page: number }>(
  'storefront/loadPublished',
  async ({ page }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const query = { limit: PUBLISHED_PAGE_SIZE, offset: pageOffset(page, PUBLISHED_PAGE_SIZE) }
    const outcome = await settle<PublishedPage, StorefrontError>(tools, () =>
      extra.storefrontGateway.listPublished(query, extra.requestScope.signal()),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(outcome.result.value)
  },
)
