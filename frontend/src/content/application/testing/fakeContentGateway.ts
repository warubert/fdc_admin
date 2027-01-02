// Apenas para testes: gateway de conteúdo com respostas programáveis e registro de chamadas.
import { createFake, type FakeControls } from '../../../test/fakeGateway'
import type { Banner, BannerContent } from '../../domain/banner'
import type { ContentError } from '../../domain/contentError'
import type { Page, PageContent } from '../../domain/page'
import type { ContentImage, PublicationTrail } from '../../domain/publication'
import type { StoreInformation, StoreInformationView } from '../../domain/storeInformation'
import type { ContentGateway, ContentResult } from '../ports'

export const PAGE_ID = '22222222-2222-4222-8222-222222222222'
export const BANNER_ID = '33333333-3333-4333-8333-333333333333'
/** 28/12/2026 23:37 em America/Sao_Paulo. */
export const CONTENT_AT = 1_798_511_878

export const contentOk = <T>(value: T): ContentResult<T> => ({ ok: true, value })
export const contentFail = (
  kind: ContentError['kind'],
  extra: Partial<ContentError> = {},
): ContentResult<never> => ({ ok: false, error: { kind, ...extra } })

const trail: PublicationTrail = {
  publishedAt: null,
  publishedByUserId: null,
  unpublishedAt: null,
  unpublishedByUserId: null,
}

export function contentImage(overrides: Partial<ContentImage> = {}): ContentImage {
  return {
    id: 'image-1',
    contentType: 'image/png',
    sizeBytes: 1024,
    uploadedAt: CONTENT_AT,
    ...overrides,
  }
}

export function storeInformation(overrides: Partial<StoreInformation> = {}): StoreInformation {
  return {
    displayName: 'Loja Alfa',
    description: 'Roupas',
    legalName: null,
    cnpj: null,
    contactEmail: 'contato@example.test',
    contactPhone: '11 99999-0000',
    address: null,
    socialLinks: {
      instagramUrl: null,
      facebookUrl: null,
      tiktokUrl: null,
      whatsappUrl: null,
      youtubeUrl: null,
    },
    seo: { title: null, description: null },
    announcement: null,
    logo: null,
    ...overrides,
  }
}

export function storeInformationView(
  overrides: Partial<StoreInformationView> = {},
): StoreInformationView {
  return {
    draft: null,
    published: null,
    publishedAt: null,
    publishedByUserId: null,
    ...overrides,
  }
}

const pageContent: PageContent = {
  title: 'Trocas e devoluções',
  body: 'Texto da página',
  seo: { title: null, description: null },
  showInMenu: false,
}

export function page(overrides: Partial<Page> = {}): Page {
  return {
    id: PAGE_ID,
    slug: 'trocas',
    draft: pageContent,
    published: null,
    status: 'draft',
    scheduledStartAt: null,
    scheduledEndAt: null,
    isLive: false,
    trail,
    createdAt: CONTENT_AT,
    updatedAt: CONTENT_AT,
    ...overrides,
  }
}

export const publishedPage = (overrides: Partial<Page> = {}) =>
  page({
    status: 'published',
    isLive: true,
    published: pageContent,
    trail: { ...trail, publishedAt: CONTENT_AT },
    ...overrides,
  })

const bannerContent: BannerContent = {
  title: 'Liquidação',
  subtitle: null,
  targetUrl: '/colecoes/verao',
  image: null,
}

export function banner(overrides: Partial<Banner> = {}): Banner {
  return {
    id: BANNER_ID,
    placement: 'home_hero',
    sortOrder: 0,
    hasImage: false,
    draft: bannerContent,
    published: null,
    status: 'draft',
    scheduledStartAt: null,
    scheduledEndAt: null,
    isLive: false,
    trail,
    createdAt: CONTENT_AT,
    updatedAt: CONTENT_AT,
    ...overrides,
  }
}

export const bannerWithImage = (overrides: Partial<Banner> = {}) =>
  banner({ hasImage: true, draft: { ...bannerContent, image: contentImage() }, ...overrides })

export type FakeContentGateway = ContentGateway & FakeControls<ContentGateway>

export function createFakeContentGateway(): FakeContentGateway {
  const ok = contentOk(undefined)
  const info = contentOk(storeInformationView())
  return createFake<ContentGateway>({
    getStoreInformation: info,
    saveStoreInformation: info,
    publishStoreInformation: info,
    downloadLogo: () => contentOk(new Blob(['logo'], { type: 'image/png' })),
    uploadLogo: contentOk(contentImage()),
    removeLogo: ok,
    listPages: contentOk([]),
    getPage: contentOk(page()),
    createPage: contentOk(page()),
    savePage: contentOk(page()),
    deletePage: ok,
    publishPage: contentOk(publishedPage()),
    schedulePage: contentOk(page({ status: 'scheduled' })),
    unpublishPage: contentOk(page()),
    listBanners: contentOk([]),
    getBanner: contentOk(banner()),
    createBanner: contentOk(banner()),
    saveBanner: contentOk(banner()),
    deleteBanner: ok,
    publishBanner: contentOk(bannerWithImage({ status: 'published' })),
    scheduleBanner: contentOk(bannerWithImage({ status: 'scheduled' })),
    unpublishBanner: contentOk(banner()),
    downloadBannerImage: () => contentOk(new Blob(['banner'], { type: 'image/png' })),
    uploadBannerImage: contentOk(contentImage()),
    removeBannerImage: ok,
  })
}
