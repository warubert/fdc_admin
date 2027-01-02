import { createAuthorizedClient } from '../../api/client'
import type { components, paths as StorefrontPaths } from '../../api/generated/storefront'
import type { CredentialStore } from '../../identity/application/ports'
import type { ContentGateway } from '../application/ports'
import {
  COMMON_ERRORS,
  empty,
  guard,
  IMAGE_REASONS,
  isInt,
  isNullableInt,
  isNullableText,
  isRecord,
  isText,
  parseItems,
  parseBlob,
  parsed,
  parseImage,
  parseSeo,
  parseTrail,
  rawBody,
  type StatusMap,
} from './contentHttp'
import {
  PLACEMENT_LABELS,
  type Banner,
  type BannerContent,
  type BannerInput,
  type BannerPlacement,
} from '../domain/banner'
import type { Page, PageContent, PageInput } from '../domain/page'
import type { PublicationStatus, Schedule } from '../domain/publication'
import type {
  Address,
  Announcement,
  SocialLinks,
  StoreInformation,
  StoreInformationInput,
  StoreInformationView,
} from '../domain/storeInformation'

export interface HttpContentGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

type Schemas = components['schemas']

const ADMIN = '/api/v1/admin/storefront'
const INFORMATION = `${ADMIN}/store-information` as const
const PUBLISH_INFORMATION = `${ADMIN}/store-information/publish` as const
const LOGO = `${ADMIN}/store-information/logo` as const

const READ: StatusMap = { ...COMMON_ERRORS }
const FOUND: StatusMap = { ...COMMON_ERRORS, 404: 'not_found' }
const SAVE: StatusMap = { ...COMMON_ERRORS, 413: 'validation', 422: 'validation' }
const DRAFT: StatusMap = { ...SAVE, 409: 'conflict' }

const PAGES = `${ADMIN}/pages` as const
const PAGE = `${ADMIN}/pages/{page_id}` as const
const PUBLISH_PAGE = `${ADMIN}/pages/{page_id}/publish` as const
const SCHEDULE_PAGE = `${ADMIN}/pages/{page_id}/schedule` as const
const UNPUBLISH_PAGE = `${ADMIN}/pages/{page_id}/unpublish` as const

const LIST: StatusMap = { ...COMMON_ERRORS, 422: 'validation' }
const ITEM: StatusMap = { ...FOUND, 422: 'validation' }
const ITEM_CONFLICT: StatusMap = { ...ITEM, 409: 'conflict' }

const SLUG_TAKEN = new Set(['page_slug_taken'] as const)
const SLUG_REASONS = new Set(['page_slug_taken', 'page_slug_locked'] as const)
const PUBLISHED_REASONS = new Set(['content_published'] as const)
const TRANSITION = new Set(['invalid_transition'] as const)

const STATUSES: ReadonlySet<unknown> = new Set<PublicationStatus>([
  'draft',
  'published',
  'scheduled',
])

/** Situação, janela, "no ar", trilha e datas, comuns a páginas e banners. */
function parsePublishable(data: Record<string, unknown>) {
  const {
    id,
    status,
    scheduled_start_at: scheduledStartAt,
    scheduled_end_at: scheduledEndAt,
    is_live: isLive,
    created_at: createdAt,
    updated_at: updatedAt,
  } = data
  const trail = parseTrail(data)
  if (!isText(id) || !STATUSES.has(status) || typeof isLive !== 'boolean' || !trail) return null
  if (!isNullableInt(scheduledStartAt) || !isNullableInt(scheduledEndAt)) return null
  if (!isInt(createdAt) || !isInt(updatedAt)) return null
  return {
    id,
    status: status as PublicationStatus,
    scheduledStartAt,
    scheduledEndAt,
    isLive,
    trail,
    createdAt,
    updatedAt,
  }
}

function parsePageContent(data: unknown): PageContent | null {
  if (!isRecord(data) || !isText(data.title) || !isText(data.body)) return null
  // Ausente em backend anterior à ADR-041.
  const showInMenu = data.show_in_menu ?? false
  if (typeof showInMenu !== 'boolean') return null
  const seo = parseSeo(data.seo)
  return seo && { title: data.title, body: data.body, seo, showInMenu }
}

function parsePage(data: unknown): Page | null {
  if (!isRecord(data) || !isText(data.slug)) return null
  const common = parsePublishable(data)
  const draft = parsePageContent(data.draft)
  const published = data.published === null ? null : parsePageContent(data.published)
  if (!common || !draft || (data.published !== null && !published)) return null
  return { ...common, slug: data.slug, draft, published }
}

const pageBody = (input: PageInput): Schemas['PageInput'] => ({
  slug: input.slug,
  title: input.title,
  body: input.body,
  seo: { title: input.seo.title, description: input.seo.description },
  show_in_menu: input.showInMenu,
})

const scheduleBody = (schedule: Schedule): Schemas['Schedule'] => ({
  starts_at: schedule.startsAt,
  ends_at: schedule.endsAt,
})

const BANNERS = `${ADMIN}/banners` as const
const BANNER = `${ADMIN}/banners/{banner_id}` as const
const PUBLISH_BANNER = `${ADMIN}/banners/{banner_id}/publish` as const
const SCHEDULE_BANNER = `${ADMIN}/banners/{banner_id}/schedule` as const
const UNPUBLISH_BANNER = `${ADMIN}/banners/{banner_id}/unpublish` as const
const BANNER_IMAGE = `${ADMIN}/banners/{banner_id}/image` as const

const IMAGE_REQUIRED = new Set(['banner_image_required'] as const)
const UPLOAD_REASONS = new Set(IMAGE_REASONS)
const PLACEMENTS: ReadonlySet<unknown> = new Set(Object.keys(PLACEMENT_LABELS))

function parseBannerContent(data: unknown): BannerContent | null {
  if (!isRecord(data) || !isText(data.title)) return null
  const { subtitle, target_url: targetUrl } = data
  if (!isNullableText(subtitle) || !isNullableText(targetUrl)) return null
  const image = data.image == null ? null : parseImage(data.image)
  if (data.image != null && !image) return null
  return {
    title: data.title,
    subtitle: subtitle ?? null,
    targetUrl: targetUrl ?? null,
    image,
  }
}

function parseBanner(data: unknown): Banner | null {
  if (!isRecord(data)) return null
  const { placement, sort_order: sortOrder, has_image: hasImage } = data
  if (!PLACEMENTS.has(placement) || !isInt(sortOrder) || typeof hasImage !== 'boolean') return null
  const common = parsePublishable(data)
  const draft = parseBannerContent(data.draft)
  const published = data.published === null ? null : parseBannerContent(data.published)
  if (!common || !draft || (data.published !== null && !published)) return null
  return {
    ...common,
    placement: placement as BannerPlacement,
    sortOrder,
    hasImage,
    draft,
    published,
  }
}

const bannerBody = (input: BannerInput): Schemas['BannerInput'] => ({
  placement: input.placement,
  sort_order: input.sortOrder,
  title: input.title,
  subtitle: input.subtitle,
  target_url: input.targetUrl,
})

const DRAFT_REASONS = new Set(['store_information_draft_missing'] as const)
const LOGO_REASONS = new Set(['store_information_draft_missing', ...IMAGE_REASONS] as const)

/** Objeto em que cada campo conhecido é texto, `null` ou ausente. */
function parseTexts<T>(data: unknown, fields: Record<keyof T, string>): T | null {
  if (!isRecord(data)) return null
  const entries = Object.entries(fields as Record<string, string>)
  if (!entries.every(([, key]) => isNullableText(data[key]))) return null
  return Object.fromEntries(entries.map(([name, key]) => [name, data[key] ?? null])) as T
}

const ADDRESS_FIELDS: Record<keyof Address, string> = {
  street: 'street',
  number: 'number',
  complement: 'complement',
  district: 'district',
  city: 'city',
  state: 'state',
  postalCode: 'postal_code',
}

const SOCIAL_FIELDS: Record<keyof SocialLinks, string> = {
  instagramUrl: 'instagram_url',
  facebookUrl: 'facebook_url',
  tiktokUrl: 'tiktok_url',
  whatsappUrl: 'whatsapp_url',
  youtubeUrl: 'youtube_url',
}

/** Sem texto não há faixa (ADR-038); `undefined` quando está fora do contrato. */
function parseAnnouncement(data: unknown): Announcement | null | undefined {
  if (data == null) return null
  if (Array.isArray(data)) return undefined
  const fields = { text: 'text', targetUrl: 'target_url' }
  const value = parseTexts<{ text: string | null; targetUrl: string | null }>(data, fields)
  if (!value) return undefined
  return value.text ? { text: value.text, targetUrl: value.targetUrl } : null
}

function parseInformation(data: unknown): StoreInformation | null {
  if (!isRecord(data) || !isText(data.display_name)) return null
  const { description, legal_name: legalName, cnpj } = data
  const { contact_email: contactEmail, contact_phone: contactPhone } = data
  if (!isNullableText(legalName) || !isNullableText(cnpj)) return null
  if (!isNullableText(description) || !isNullableText(contactEmail)) return null
  if (!isNullableText(contactPhone)) return null
  const address = data.address == null ? null : parseTexts<Address>(data.address, ADDRESS_FIELDS)
  const socialLinks = parseTexts<SocialLinks>(data.social_links ?? {}, SOCIAL_FIELDS)
  const seo = parseSeo(data.seo)
  const announcement = parseAnnouncement(data.announcement)
  const logo = data.logo == null ? null : parseImage(data.logo)
  if ((data.address != null && !address) || !socialLinks || !seo) return null
  if (announcement === undefined || (data.logo != null && !logo)) return null
  return {
    displayName: data.display_name,
    description: description ?? null,
    legalName: legalName ?? null,
    cnpj: cnpj ?? null,
    contactEmail: contactEmail ?? null,
    contactPhone: contactPhone ?? null,
    address,
    socialLinks,
    seo,
    announcement,
    logo,
  }
}

function parseView(data: unknown): StoreInformationView | null {
  if (!isRecord(data)) return null
  const { published_at: publishedAt, published_by_user_id: by } = data
  const draft = data.draft === null ? null : parseInformation(data.draft)
  const published = data.published === null ? null : parseInformation(data.published)
  if (data.draft !== null && !draft) return null
  if (data.published !== null && !published) return null
  if (!isNullableInt(publishedAt) || !isNullableText(by)) return null
  return { draft, published, publishedAt, publishedByUserId: by ?? null }
}

const toDto = (values: object, fields: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(fields).map(([name, key]) => [
      key,
      (values as Record<string, string | null>)[name],
    ]),
  )

const informationBody = (input: StoreInformationInput): Schemas['StoreInformation'] => ({
  display_name: input.displayName,
  description: input.description,
  legal_name: input.legalName,
  cnpj: input.cnpj,
  contact_email: input.contactEmail,
  contact_phone: input.contactPhone,
  address: input.address && toDto(input.address, ADDRESS_FIELDS),
  social_links: toDto(input.socialLinks, SOCIAL_FIELDS),
  seo: { title: input.seo.title, description: input.seo.description },
  // O `PUT` substitui tudo: sem o campo, a faixa seria apagada do rascunho.
  announcement: input.announcement && {
    text: input.announcement.text,
    target_url: input.announcement.targetUrl,
  },
})

/** Gateway do conteúdo sobre o cliente tipado autenticado; nada é registrado em log. */
export function createHttpContentGateway(options: HttpContentGatewayOptions): ContentGateway {
  const client = createAuthorizedClient<StorefrontPaths>(options)

  const information: Partial<ContentGateway> = {
    getStoreInformation: (signal) =>
      guard(async () => parsed(await client.GET(INFORMATION, { signal }), 200, parseView, READ)),
    saveStoreInformation: (input) =>
      guard(async () =>
        parsed(
          await client.PUT(INFORMATION, { body: informationBody(input) }),
          200,
          parseView,
          SAVE,
        ),
      ),
    publishStoreInformation: () =>
      guard(async () =>
        parsed(await client.POST(PUBLISH_INFORMATION), 200, parseView, DRAFT, DRAFT_REASONS),
      ),
    downloadLogo: (signal) =>
      guard(async () =>
        parsed(await client.GET(LOGO, { parseAs: 'blob', signal }), 200, parseBlob, FOUND),
      ),
    uploadLogo: (file) =>
      guard(async () =>
        parsed(await client.PUT(LOGO, rawBody(file)), 200, parseImage, DRAFT, LOGO_REASONS),
      ),
    removeLogo: () => guard(async () => empty(await client.DELETE(LOGO), FOUND)),
  }

  const byPage = (id: string) => ({ params: { path: { page_id: id } } })

  const pages: Partial<ContentGateway> = {
    listPages: (query, signal) =>
      guard(async () =>
        parsed(
          await client.GET(PAGES, { params: { query: { ...query } }, signal }),
          200,
          parseItems(parsePage),
          LIST,
        ),
      ),
    getPage: (id, signal) =>
      guard(async () =>
        parsed(await client.GET(PAGE, { ...byPage(id), signal }), 200, parsePage, ITEM),
      ),
    createPage: (input) =>
      guard(async () =>
        parsed(
          await client.POST(PAGES, { body: pageBody(input) }),
          201,
          parsePage,
          DRAFT,
          SLUG_TAKEN,
        ),
      ),
    savePage: (id, input) =>
      guard(async () =>
        parsed(
          await client.PUT(PAGE, { ...byPage(id), body: pageBody(input) }),
          200,
          parsePage,
          ITEM_CONFLICT,
          SLUG_REASONS,
        ),
      ),
    deletePage: (id) =>
      guard(async () =>
        empty(await client.DELETE(PAGE, byPage(id)), ITEM_CONFLICT, PUBLISHED_REASONS),
      ),
    publishPage: (id) =>
      guard(async () => parsed(await client.POST(PUBLISH_PAGE, byPage(id)), 200, parsePage, ITEM)),
    schedulePage: (id, schedule) =>
      guard(async () =>
        parsed(
          await client.POST(SCHEDULE_PAGE, { ...byPage(id), body: scheduleBody(schedule) }),
          200,
          parsePage,
          ITEM,
        ),
      ),
    unpublishPage: (id) =>
      guard(async () =>
        parsed(
          await client.POST(UNPUBLISH_PAGE, byPage(id)),
          200,
          parsePage,
          ITEM_CONFLICT,
          TRANSITION,
        ),
      ),
  }

  const byBanner = (id: string) => ({ params: { path: { banner_id: id } } })

  const banners: Partial<ContentGateway> = {
    listBanners: (query, signal) =>
      guard(async () =>
        parsed(
          await client.GET(BANNERS, { params: { query: { ...query } }, signal }),
          200,
          parseItems(parseBanner),
          LIST,
        ),
      ),
    getBanner: (id, signal) =>
      guard(async () =>
        parsed(await client.GET(BANNER, { ...byBanner(id), signal }), 200, parseBanner, ITEM),
      ),
    createBanner: (input) =>
      guard(async () =>
        parsed(await client.POST(BANNERS, { body: bannerBody(input) }), 201, parseBanner, SAVE),
      ),
    saveBanner: (id, input) =>
      guard(async () =>
        parsed(
          await client.PUT(BANNER, { ...byBanner(id), body: bannerBody(input) }),
          200,
          parseBanner,
          ITEM,
        ),
      ),
    deleteBanner: (id) =>
      guard(async () =>
        empty(await client.DELETE(BANNER, byBanner(id)), ITEM_CONFLICT, PUBLISHED_REASONS),
      ),
    publishBanner: (id) =>
      guard(async () =>
        parsed(
          await client.POST(PUBLISH_BANNER, byBanner(id)),
          200,
          parseBanner,
          ITEM_CONFLICT,
          IMAGE_REQUIRED,
        ),
      ),
    scheduleBanner: (id, schedule) =>
      guard(async () =>
        parsed(
          await client.POST(SCHEDULE_BANNER, { ...byBanner(id), body: scheduleBody(schedule) }),
          200,
          parseBanner,
          ITEM_CONFLICT,
          IMAGE_REQUIRED,
        ),
      ),
    unpublishBanner: (id) =>
      guard(async () =>
        parsed(
          await client.POST(UNPUBLISH_BANNER, byBanner(id)),
          200,
          parseBanner,
          ITEM_CONFLICT,
          TRANSITION,
        ),
      ),
    downloadBannerImage: (id, signal) =>
      guard(async () =>
        parsed(
          await client.GET(BANNER_IMAGE, { ...byBanner(id), parseAs: 'blob', signal }),
          200,
          parseBlob,
          ITEM,
        ),
      ),
    uploadBannerImage: (id, file) =>
      guard(async () =>
        parsed(
          await client.PUT(BANNER_IMAGE, { ...byBanner(id), ...rawBody(file) }),
          200,
          parseImage,
          ITEM,
          UPLOAD_REASONS,
        ),
      ),
    removeBannerImage: (id) =>
      guard(async () => empty(await client.DELETE(BANNER_IMAGE, byBanner(id)), ITEM)),
  }

  return { ...information, ...pages, ...banners } as ContentGateway
}
