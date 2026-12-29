import { createSlice, type Draft } from '@reduxjs/toolkit'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  loadPublication,
  loadPublishedProducts,
  publishProduct,
  unpublishProduct,
} from '../application/publicationThunks'
import type { ProductPublication, PublishedProduct, StorefrontError } from '../domain/publication'

type LoadStatus = 'idle' | 'loading' | 'ready' | 'failed'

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
  },
})
