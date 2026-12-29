import { createSlice, type Draft } from '@reduxjs/toolkit'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  failLoad,
  finishLoad,
  idleEntry,
  startLoad,
  type LoadEntry,
  type LoadStatus,
} from '../../shared/state/loadEntry'
import {
  addCollectionProduct,
  createCollection,
  deleteCollection,
  loadCollection,
  loadCollections,
  publishCollection,
  removeCollectionProduct,
  reorderCollectionProducts,
  saveCollection,
  unpublishCollection,
} from '../application/collectionThunks'
import {
  createSection,
  deleteSection,
  loadCollectionOptions,
  loadHomepage,
  publishHomepage,
  reorderSections,
  saveSection,
  unpublishHomepage,
} from '../application/homepageThunks'
import { loadProductNames } from '../application/productNameThunks'
import {
  loadPublication,
  loadPublishedProducts,
  publishProduct,
  unpublishProduct,
} from '../application/publicationThunks'
import {
  loadDomains,
  loadStorefrontSettings,
  registerDomain,
  removeDomain,
  saveStorefrontSettings,
} from '../application/settingsThunks'
import type { Collection, CollectionStatus, CollectionSummary } from '../domain/collection'
import type { Domain } from '../domain/domain'
import type { Homepage } from '../domain/homepage'
import type { ProductNameEntry } from '../domain/productNames'
import type { ProductPublication, PublishedProduct, StorefrontError } from '../domain/publication'
import type { StorefrontSettings } from '../domain/settings'

type Entry<T> = LoadEntry<StorefrontError> & { data: T | null }

/** data-model.md → Estado (slice `storefront`). Vitrine da loja ativa, só em memória. */
export interface StorefrontState {
  /** Estado de publicação de um produto por vez: o da página aberta. */
  publication: {
    productId: string | null
    status: LoadStatus
    data: ProductPublication | null
    error: StorefrontError | null
    /** Última leitura aceita; respostas de pedidos anteriores são ignoradas. */
    requestId: string | null
  }
  published: {
    status: LoadStatus
    page: number
    items: PublishedProduct[]
    total: number
    error: StorefrontError | null
    requestId: string | null
    /** A loja mudou com a lista já aberta: a próxima consulta recomeça na página 1. */
    firstPageRequired: boolean
  }
  settings: Entry<StorefrontSettings>
  domains: LoadEntry<StorefrontError> & { items: Domain[] }
  collections: LoadEntry<StorefrontError> & {
    query: { status?: CollectionStatus; page: number }
    items: CollectionSummary[]
  }
  collection: Entry<Collection> & { id: string | null }
  homepage: Entry<Homepage>
  /** Nomes para o select e os resumos da homepage. */
  collectionOptions: LoadEntry<StorefrontError> & { items: CollectionSummary[] }
  productNames: LoadEntry<StorefrontError> & { entries: Record<string, ProductNameEntry> }
}

export const initialStorefrontState: StorefrontState = {
  publication: { productId: null, status: 'idle', data: null, error: null, requestId: null },
  published: {
    status: 'idle',
    page: 1,
    items: [],
    total: 0,
    error: null,
    requestId: null,
    firstPageRequired: false,
  },
  settings: { ...idleEntry, data: null },
  domains: { ...idleEntry, items: [] },
  collections: { ...idleEntry, query: { page: 1 }, items: [] },
  collection: { ...idleEntry, id: null, data: null },
  homepage: { ...idleEntry, data: null },
  collectionOptions: { ...idleEntry, items: [] },
  productNames: { ...idleEntry, entries: {} },
}

/** Publicar e retirar devolvem o estado atual: substitui o dado e invalida leituras em voo. */
function applyMutation(state: Draft<StorefrontState>, data: ProductPublication) {
  if (state.publication.productId !== data.productId) return
  state.publication = {
    productId: data.productId,
    status: 'ready',
    data,
    error: null,
    requestId: null,
  }
}

const openCollection = (data: Collection) => ({
  id: data.id,
  status: 'ready' as const,
  error: null,
  requestId: null,
  data,
})

export const storefrontSlice = createSlice({
  name: 'storefront',
  initialState: initialStorefrontState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, (state) => {
        const listOpened = state.published.status !== 'idle' || state.published.firstPageRequired
        return {
          ...initialStorefrontState,
          published: { ...initialStorefrontState.published, firstPageRequired: listOpened },
        }
      })
      .addCase(sessionEnded, () => initialStorefrontState)
      .addCase(loadStorefrontSettings.pending, (state, action) => {
        startLoad(state.settings, action.meta.requestId)
      })
      .addCase(loadStorefrontSettings.fulfilled, (state, action) => {
        if (finishLoad(state.settings, action.meta)) state.settings.data = action.payload
      })
      .addCase(loadStorefrontSettings.rejected, (state, action) => {
        failLoad(state.settings, action.meta, action.payload)
      })
      .addCase(loadProductNames.pending, (state, action) => {
        startLoad(state.productNames, action.meta.requestId)
      })
      .addCase(loadProductNames.fulfilled, (state, action) => {
        if (!finishLoad(state.productNames, action.meta)) return
        Object.assign(state.productNames.entries, action.payload)
      })
      .addCase(loadProductNames.rejected, (state, action) => {
        failLoad(state.productNames, action.meta, action.payload)
      })
      .addCase(loadPublication.pending, (state, action) => {
        const { productId } = action.meta.arg
        if (state.publication.productId !== productId) state.publication.data = null
        state.publication.productId = productId
        state.publication.status = 'loading'
        state.publication.error = null
        state.publication.requestId = action.meta.requestId
      })
      .addCase(loadPublication.fulfilled, (state, action) => {
        if (state.publication.requestId !== action.meta.requestId) return
        state.publication.status = 'ready'
        state.publication.data = action.payload
      })
      .addCase(loadPublication.rejected, (state, action) => {
        if (state.publication.requestId !== action.meta.requestId || action.meta.discarded) return
        state.publication.status = 'failed'
        state.publication.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(publishProduct.fulfilled, (state, action) => applyMutation(state, action.payload))
      .addCase(unpublishProduct.fulfilled, (state, action) => applyMutation(state, action.payload))
      .addCase(loadPublishedProducts.pending, (state, action) => {
        const { page } = action.meta.arg
        if (state.published.page !== page) state.published.items = []
        state.published.page = page
        state.published.status = 'loading'
        state.published.error = null
        state.published.requestId = action.meta.requestId
        state.published.firstPageRequired = false
      })
      .addCase(loadPublishedProducts.fulfilled, (state, action) => {
        if (state.published.requestId !== action.meta.requestId) return
        state.published.status = 'ready'
        state.published.items = action.payload.items as Draft<PublishedProduct>[]
        state.published.total = action.payload.total
      })
      .addCase(loadPublishedProducts.rejected, (state, action) => {
        if (state.published.requestId !== action.meta.requestId || action.meta.discarded) return
        state.published.status = 'failed'
        state.published.error = action.payload ?? { kind: 'unexpected' }
      })

    builder
      .addCase(loadCollections.pending, (state, action) => {
        const { status, page } = action.meta.arg
        const { query } = state.collections
        if (query.status !== status || query.page !== page) state.collections.items = []
        state.collections.query = { status, page }
        startLoad(state.collections, action.meta.requestId)
      })
      .addCase(loadCollections.fulfilled, (state, action) => {
        if (finishLoad(state.collections, action.meta)) {
          state.collections.items = action.payload as Draft<CollectionSummary>[]
        }
      })
      .addCase(loadCollections.rejected, (state, action) => {
        failLoad(state.collections, action.meta, action.payload)
      })
      .addCase(loadCollection.pending, (state, action) => {
        const { id } = action.meta.arg
        if (state.collection.id !== id) state.collection.data = null
        state.collection.id = id
        startLoad(state.collection, action.meta.requestId)
      })
      .addCase(loadCollection.fulfilled, (state, action) => {
        if (finishLoad(state.collection, action.meta)) {
          state.collection.data = action.payload as Draft<Collection>
        }
      })
      .addCase(loadCollection.rejected, (state, action) => {
        failLoad(state.collection, action.meta, action.payload)
      })
      .addCase(createCollection.fulfilled, (state, action) => {
        state.collection = openCollection(action.payload as Draft<Collection>)
      })
      .addCase(deleteCollection.fulfilled, (state, action) => {
        const { id } = action.meta.arg
        state.collections.items = state.collections.items.filter((item) => item.id !== id)
        if (state.collection.id === id) state.collection = { ...initialStorefrontState.collection }
      })

    for (const thunk of [
      saveCollection,
      publishCollection,
      unpublishCollection,
      addCollectionProduct,
      removeCollectionProduct,
      reorderCollectionProducts,
    ]) {
      builder.addCase(thunk.fulfilled, (state, action) => {
        if (state.collection.id !== action.payload.id) return
        state.collection = openCollection(action.payload as Draft<Collection>)
      })
    }

    builder
      .addCase(loadHomepage.pending, (state, action) => {
        startLoad(state.homepage, action.meta.requestId)
      })
      .addCase(loadHomepage.fulfilled, (state, action) => {
        if (finishLoad(state.homepage, action.meta)) {
          state.homepage.data = action.payload as Draft<Homepage>
        }
      })
      .addCase(loadHomepage.rejected, (state, action) => {
        failLoad(state.homepage, action.meta, action.payload)
      })
      .addCase(loadCollectionOptions.pending, (state, action) => {
        startLoad(state.collectionOptions, action.meta.requestId)
      })
      .addCase(loadCollectionOptions.fulfilled, (state, action) => {
        if (finishLoad(state.collectionOptions, action.meta)) {
          state.collectionOptions.items = action.payload as Draft<CollectionSummary>[]
        }
      })
      .addCase(loadCollectionOptions.rejected, (state, action) => {
        failLoad(state.collectionOptions, action.meta, action.payload)
      })
      .addCase(createSection.fulfilled, (state, action) => {
        state.homepage.data?.draftSections.push(
          action.payload as Draft<Homepage>['draftSections'][0],
        )
      })
      .addCase(saveSection.fulfilled, (state, action) => {
        const sections = state.homepage.data?.draftSections
        const index = sections?.findIndex((item) => item.id === action.payload.id) ?? -1
        if (sections && index >= 0) {
          sections[index] = action.payload as Draft<Homepage>['draftSections'][0]
        }
      })
      .addCase(deleteSection.fulfilled, (state, action) => {
        if (!state.homepage.data) return
        state.homepage.data.draftSections = state.homepage.data.draftSections.filter(
          (item) => item.id !== action.meta.arg.id,
        )
      })

    for (const thunk of [reorderSections, publishHomepage, unpublishHomepage]) {
      builder.addCase(thunk.fulfilled, (state, action) => {
        state.homepage = {
          status: 'ready',
          error: null,
          requestId: null,
          data: action.payload as Draft<Homepage>,
        }
      })
    }

    builder
      .addCase(saveStorefrontSettings.fulfilled, (state, action) => {
        state.settings = { status: 'ready', error: null, requestId: null, data: action.payload }
      })
      .addCase(loadDomains.pending, (state, action) => {
        startLoad(state.domains, action.meta.requestId)
      })
      .addCase(loadDomains.fulfilled, (state, action) => {
        if (finishLoad(state.domains, action.meta)) state.domains.items = action.payload
      })
      .addCase(loadDomains.rejected, (state, action) => {
        failLoad(state.domains, action.meta, action.payload)
      })
      .addCase(registerDomain.fulfilled, (state, action) => {
        state.domains.items.push(action.payload)
      })
      .addCase(removeDomain.fulfilled, (state, action) => {
        state.domains.items = state.domains.items.filter((item) => item.id !== action.meta.arg.id)
      })
  },
})
