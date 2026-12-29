import type { IdentityRootState } from '../../identity/state/types'
import type { ContentState } from './contentSlice'

/** Parte do estado raiz que o conteúdo conhece. */
export interface ContentRootState extends IdentityRootState {
  content: ContentState
}

export const selectStoreInformation = (state: ContentRootState) => state.content.information
export const selectPages = (state: ContentRootState) => state.content.pages
export const selectBanners = (state: ContentRootState) => state.content.banners

/** `null` se a página guardada é outra. */
export const selectPage = (state: ContentRootState, id: string) =>
  state.content.page.id === id ? state.content.page : null

export const selectBanner = (state: ContentRootState, id: string) =>
  state.content.banner.id === id ? state.content.banner : null
