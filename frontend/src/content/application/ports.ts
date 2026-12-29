import type { ObjectUrls } from '../../catalog/application/ports'
import type { Clock, RequestScope } from '../../identity/application/ports'
import type { Banner, BannerInput, BannerPlacement } from '../domain/banner'
import type { ContentError } from '../domain/contentError'
import type { Page, PageInput } from '../domain/page'
import type { ContentImage, PublicationStatus, Schedule } from '../domain/publication'
import type { StoreInformationInput, StoreInformationView } from '../domain/storeInformation'

export type ContentResult<T> = { ok: true; value: T } | { ok: false; error: ContentError }

export interface PageQuery {
  readonly status?: PublicationStatus
  readonly limit: number
  readonly offset: number
}

export interface BannerQuery extends PageQuery {
  readonly placement?: BannerPlacement
}

/**
 * Porta do conteúdo da vitrine (contracts/content-gateway.md). Nunca lança para respostas HTTP ou
 * rede; só as consultas são repetidas após renovar a sessão.
 */
export interface ContentGateway {
  getStoreInformation(signal?: AbortSignal): Promise<ContentResult<StoreInformationView>>
  saveStoreInformation(input: StoreInformationInput): Promise<ContentResult<StoreInformationView>>
  publishStoreInformation(): Promise<ContentResult<StoreInformationView>>
  downloadLogo(signal?: AbortSignal): Promise<ContentResult<Blob>>
  uploadLogo(file: Blob): Promise<ContentResult<ContentImage>>
  removeLogo(): Promise<ContentResult<void>>

  listPages(query: PageQuery, signal?: AbortSignal): Promise<ContentResult<Page[]>>
  getPage(id: string, signal?: AbortSignal): Promise<ContentResult<Page>>
  createPage(input: PageInput): Promise<ContentResult<Page>>
  savePage(id: string, input: PageInput): Promise<ContentResult<Page>>
  deletePage(id: string): Promise<ContentResult<void>>
  publishPage(id: string): Promise<ContentResult<Page>>
  schedulePage(id: string, schedule: Schedule): Promise<ContentResult<Page>>
  unpublishPage(id: string): Promise<ContentResult<Page>>

  listBanners(query: BannerQuery, signal?: AbortSignal): Promise<ContentResult<Banner[]>>
  getBanner(id: string, signal?: AbortSignal): Promise<ContentResult<Banner>>
  /** Não idempotente: nunca repetido. */
  createBanner(input: BannerInput): Promise<ContentResult<Banner>>
  saveBanner(id: string, input: BannerInput): Promise<ContentResult<Banner>>
  deleteBanner(id: string): Promise<ContentResult<void>>
  publishBanner(id: string): Promise<ContentResult<Banner>>
  scheduleBanner(id: string, schedule: Schedule): Promise<ContentResult<Banner>>
  unpublishBanner(id: string): Promise<ContentResult<Banner>>
  downloadBannerImage(id: string, signal?: AbortSignal): Promise<ContentResult<Blob>>
  uploadBannerImage(id: string, file: Blob): Promise<ContentResult<ContentImage>>
  removeBannerImage(id: string): Promise<ContentResult<void>>
}

export interface ContentDeps {
  contentGateway: ContentGateway
  objectUrls: ObjectUrls
  requestScope: RequestScope
  clock: Clock
}
