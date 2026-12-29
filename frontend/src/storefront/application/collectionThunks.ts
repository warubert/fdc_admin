import { pageOffset } from '../../catalog/domain/listPagination'
import type {
  Collection,
  CollectionInput,
  CollectionStatus,
  CollectionSummary,
} from '../domain/collection'
import { storefrontThunk } from './storefrontThunk'

export const COLLECTIONS_PAGE_SIZE = 25

export const loadCollections = storefrontThunk<
  CollectionSummary[],
  { status?: CollectionStatus; page: number }
>('storefront/loadCollections', (extra, { status, page }) =>
  extra.storefrontGateway.listCollections(
    { status, limit: COLLECTIONS_PAGE_SIZE, offset: pageOffset(page, COLLECTIONS_PAGE_SIZE) },
    extra.requestScope.signal(),
  ),
)

export const loadCollection = storefrontThunk<Collection, { id: string }>(
  'storefront/loadCollection',
  (extra, { id }) => extra.storefrontGateway.getCollection(id, extra.requestScope.signal()),
)

export const createCollection = storefrontThunk<Collection, CollectionInput>(
  'storefront/createCollection',
  (extra, input) => extra.storefrontGateway.createCollection(input),
)

export const saveCollection = storefrontThunk<Collection, { id: string; input: CollectionInput }>(
  'storefront/saveCollection',
  (extra, { id, input }) => extra.storefrontGateway.saveCollection(id, input),
)

export const deleteCollection = storefrontThunk<void, { id: string }>(
  'storefront/deleteCollection',
  (extra, { id }) => extra.storefrontGateway.deleteCollection(id),
)

export const publishCollection = storefrontThunk<Collection, { id: string }>(
  'storefront/publishCollection',
  (extra, { id }) => extra.storefrontGateway.publishCollection(id),
)

export const unpublishCollection = storefrontThunk<Collection, { id: string }>(
  'storefront/unpublishCollection',
  (extra, { id }) => extra.storefrontGateway.unpublishCollection(id),
)

export const addCollectionProduct = storefrontThunk<Collection, { id: string; productId: string }>(
  'storefront/addCollectionProduct',
  (extra, { id, productId }) => extra.storefrontGateway.addCollectionProduct(id, productId),
)

export const removeCollectionProduct = storefrontThunk<
  Collection,
  { id: string; productId: string }
>('storefront/removeCollectionProduct', (extra, { id, productId }) =>
  extra.storefrontGateway.removeCollectionProduct(id, productId),
)

export const reorderCollectionProducts = storefrontThunk<
  Collection,
  { id: string; productIds: string[] }
>('storefront/reorderCollectionProducts', (extra, { id, productIds }) =>
  extra.storefrontGateway.reorderCollectionProducts(id, productIds),
)
