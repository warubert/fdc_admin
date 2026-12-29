import { isAmbiguous } from '../../shared/application/gatewayThunk'
import { pageOffset } from '../../catalog/domain/listPagination'
import type { Banner, BannerInput, BannerPlacement } from '../domain/banner'
import type { PublicationStatus, Schedule } from '../domain/publication'
import { contentThunk, rereadOnTransition } from './contentThunk'
import { CONTENT_PAGE_SIZE } from './pageThunks'
import type { ContentGateway, ContentResult } from './ports'

export const loadBanners = contentThunk<
  Banner[],
  { status?: PublicationStatus; placement?: BannerPlacement; page: number }
>('content/loadBanners', (extra, { status, placement, page }) =>
  extra.contentGateway.listBanners(
    {
      status,
      placement,
      limit: CONTENT_PAGE_SIZE,
      offset: pageOffset(page, CONTENT_PAGE_SIZE),
    },
    extra.requestScope.signal(),
  ),
)

export const loadBanner = contentThunk<Banner, { id: string }>(
  'content/loadBanner',
  (extra, { id }) => extra.contentGateway.getBanner(id, extra.requestScope.signal()),
)

/**
 * Não idempotente (research R9): numa resposta ambígua a lista é relida antes de a tela voltar a
 * oferecer o envio; nada é reenviado.
 */
export const createBanner = contentThunk<Banner, BannerInput>(
  'content/createBanner',
  async (extra, input, dispatch) => {
    const result = await extra.contentGateway.createBanner(input)
    if (!result.ok && isAmbiguous(result.error)) {
      await dispatch(loadBanners({ page: 1 }))
    }
    return result
  },
)

export const saveBanner = contentThunk<Banner, { id: string; input: BannerInput }>(
  'content/saveBanner',
  (extra, { id, input }) => extra.contentGateway.saveBanner(id, input),
)

export const deleteBanner = contentThunk<void, { id: string }>(
  'content/deleteBanner',
  (extra, { id }) => extra.contentGateway.deleteBanner(id),
)

export const publishBanner = contentThunk<Banner, { id: string }>(
  'content/publishBanner',
  (extra, { id }) => extra.contentGateway.publishBanner(id),
)

export const scheduleBanner = contentThunk<Banner, { id: string; schedule: Schedule }>(
  'content/scheduleBanner',
  (extra, { id, schedule }) => extra.contentGateway.scheduleBanner(id, schedule),
)

export const unpublishBanner = contentThunk<Banner, { id: string }>(
  'content/unpublishBanner',
  (extra, { id }, dispatch) =>
    rereadOnTransition(extra.contentGateway.unpublishBanner(id), () =>
      dispatch(loadBanner({ id })),
    ),
)

/** A imagem muda o rascunho, mas a resposta não traz o banner: relê o dono. */
async function thenReload(
  change: Promise<ContentResult<unknown>>,
  gateway: ContentGateway,
  id: string,
): Promise<ContentResult<Banner>> {
  const result = await change
  return result.ok ? gateway.getBanner(id) : result
}

export const uploadBannerImage = contentThunk<Banner, { id: string; file: Blob }>(
  'content/uploadBannerImage',
  ({ contentGateway }, { id, file }) =>
    thenReload(contentGateway.uploadBannerImage(id, file), contentGateway, id),
)

export const removeBannerImage = contentThunk<Banner, { id: string }>(
  'content/removeBannerImage',
  ({ contentGateway }, { id }) =>
    thenReload(contentGateway.removeBannerImage(id), contentGateway, id),
)
