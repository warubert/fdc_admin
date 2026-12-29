import { createSlice, type Draft } from '@reduxjs/toolkit'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  failLoad,
  finishLoad,
  idleEntry,
  startLoad,
  type LoadEntry,
} from '../../shared/state/loadEntry'
import {
  createBanner,
  deleteBanner,
  loadBanner,
  loadBanners,
  publishBanner,
  removeBannerImage,
  saveBanner,
  scheduleBanner,
  unpublishBanner,
  uploadBannerImage,
} from '../application/bannerThunks'
import {
  createPage,
  deletePage,
  loadPage,
  loadPages,
  publishPage,
  savePage,
  schedulePage,
  unpublishPage,
} from '../application/pageThunks'
import {
  loadStoreInformation,
  publishStoreInformation,
  removeLogo,
  saveStoreInformation,
  uploadLogo,
} from '../application/storeInformationThunks'
import type { Banner, BannerPlacement } from '../domain/banner'
import type { ContentError } from '../domain/contentError'
import type { Page } from '../domain/page'
import type { PublicationStatus } from '../domain/publication'
import type { StoreInformationView } from '../domain/storeInformation'

type Entry<T> = LoadEntry<ContentError> & { data: T | null }
type ItemEntry<T> = Entry<T> & { id: string | null }
type ListEntry<T, Q> = LoadEntry<ContentError> & { query: Q; items: T[] }

export interface PagesListQuery {
  status?: PublicationStatus
  page: number
}

export interface BannersListQuery extends PagesListQuery {
  placement?: BannerPlacement
}

/** data-model.md → Estado (slice `content`). Conteúdo da loja ativa, só em memória. */
export interface ContentState {
  information: Entry<StoreInformationView>
  pages: ListEntry<Page, PagesListQuery>
  page: ItemEntry<Page>
  banners: ListEntry<Banner, BannersListQuery>
  banner: ItemEntry<Banner>
}

export const initialContentState: ContentState = {
  information: { ...idleEntry, data: null },
  pages: { ...idleEntry, query: { page: 1 }, items: [] },
  page: { ...idleEntry, id: null, data: null },
  banners: { ...idleEntry, query: { page: 1 }, items: [] },
  banner: { ...idleEntry, id: null, data: null },
}

const ready = <T>(id: string, data: T) => ({
  id,
  status: 'ready' as const,
  error: null,
  requestId: null,
  data,
})

export const contentSlice = createSlice({
  name: 'content',
  initialState: initialContentState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialContentState)
      .addCase(sessionEnded, () => initialContentState)
      .addCase(loadStoreInformation.pending, (state, action) => {
        startLoad(state.information, action.meta.requestId)
      })
      .addCase(loadStoreInformation.fulfilled, (state, action) => {
        if (!finishLoad(state.information, action.meta)) return
        state.information.data = action.payload as Draft<StoreInformationView>
      })
      .addCase(loadStoreInformation.rejected, (state, action) => {
        failLoad(state.information, action.meta, action.payload)
      })

    // Mutações devolvem a visão atual: substituem o dado e invalidam leituras em voo.
    for (const thunk of [saveStoreInformation, publishStoreInformation, uploadLogo, removeLogo]) {
      builder.addCase(thunk.fulfilled, (state, action) => {
        state.information = {
          status: 'ready',
          error: null,
          requestId: null,
          data: action.payload as Draft<StoreInformationView>,
        }
      })
    }

    builder
      .addCase(loadPages.pending, (state, action) => {
        const { status, page } = action.meta.arg
        const { query } = state.pages
        if (query.status !== status || query.page !== page) state.pages.items = []
        state.pages.query = { status, page }
        startLoad(state.pages, action.meta.requestId)
      })
      .addCase(loadPages.fulfilled, (state, action) => {
        if (finishLoad(state.pages, action.meta)) {
          state.pages.items = action.payload as Draft<Page>[]
        }
      })
      .addCase(loadPages.rejected, (state, action) => {
        failLoad(state.pages, action.meta, action.payload)
      })
      .addCase(loadPage.pending, (state, action) => {
        const { id } = action.meta.arg
        if (state.page.id !== id) state.page.data = null
        state.page.id = id
        startLoad(state.page, action.meta.requestId)
      })
      .addCase(loadPage.fulfilled, (state, action) => {
        if (finishLoad(state.page, action.meta)) state.page.data = action.payload as Draft<Page>
      })
      .addCase(loadPage.rejected, (state, action) => {
        failLoad(state.page, action.meta, action.payload)
      })
      .addCase(createPage.fulfilled, (state, action) => {
        state.page = ready(action.payload.id, action.payload as Draft<Page>)
      })
      .addCase(deletePage.fulfilled, (state, action) => {
        const { id } = action.meta.arg
        state.pages.items = state.pages.items.filter((item) => item.id !== id)
        if (state.page.id === id) state.page = { ...initialContentState.page }
      })

    for (const thunk of [savePage, publishPage, schedulePage, unpublishPage]) {
      builder.addCase(thunk.fulfilled, (state, action) => {
        const { id } = action.payload
        if (state.page.id === id) state.page = ready(id, action.payload as Draft<Page>)
      })
    }

    builder
      .addCase(loadBanners.pending, (state, action) => {
        const { status, placement, page } = action.meta.arg
        const { query } = state.banners
        const changed =
          query.status !== status || query.placement !== placement || query.page !== page
        if (changed) state.banners.items = []
        state.banners.query = { status, placement, page }
        startLoad(state.banners, action.meta.requestId)
      })
      .addCase(loadBanners.fulfilled, (state, action) => {
        if (finishLoad(state.banners, action.meta)) {
          state.banners.items = action.payload as Draft<Banner>[]
        }
      })
      .addCase(loadBanners.rejected, (state, action) => {
        failLoad(state.banners, action.meta, action.payload)
      })
      .addCase(loadBanner.pending, (state, action) => {
        const { id } = action.meta.arg
        if (state.banner.id !== id) state.banner.data = null
        state.banner.id = id
        startLoad(state.banner, action.meta.requestId)
      })
      .addCase(loadBanner.fulfilled, (state, action) => {
        if (finishLoad(state.banner, action.meta)) {
          state.banner.data = action.payload as Draft<Banner>
        }
      })
      .addCase(loadBanner.rejected, (state, action) => {
        failLoad(state.banner, action.meta, action.payload)
      })
      .addCase(createBanner.fulfilled, (state, action) => {
        state.banner = ready(action.payload.id, action.payload as Draft<Banner>)
      })
      .addCase(deleteBanner.fulfilled, (state, action) => {
        const { id } = action.meta.arg
        state.banners.items = state.banners.items.filter((item) => item.id !== id)
        if (state.banner.id === id) state.banner = { ...initialContentState.banner }
      })

    for (const thunk of [
      saveBanner,
      publishBanner,
      scheduleBanner,
      unpublishBanner,
      uploadBannerImage,
      removeBannerImage,
    ]) {
      builder.addCase(thunk.fulfilled, (state, action) => {
        const { id } = action.payload
        if (state.banner.id === id) state.banner = ready(id, action.payload as Draft<Banner>)
      })
    }
  },
})
