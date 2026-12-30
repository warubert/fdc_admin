'use client'

import { useParams, useRouter } from 'next/navigation'
import { useCallback, useState } from 'react'
import { selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { formatStoreUnix } from '../../shared/domain/storeTime'
import { ReadFields } from '../../shared/ui/ReadFields'
import { LoadFailure, Loading, Missing, ScreenHeader } from '../../shared/ui/ScreenStates'
import { useAction, type ThunkOutcome } from '../../shared/ui/useAction'
import { useLoad } from '../../shared/ui/useLoad'
import {
  selectCanManageContent,
  selectCanReadStorefront,
  selectStoreTimeZone,
} from '../../storefront/state/storefrontSelectors'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import {
  deleteBanner,
  loadBanner,
  publishBanner,
  removeBannerImage,
  saveBanner,
  scheduleBanner,
  unpublishBanner,
  uploadBannerImage,
} from '../application/bannerThunks'
import {
  bannerDraftFrom,
  hasUnpublishedBannerChanges,
  PLACEMENT_LABELS,
  toBannerInput,
  type Banner,
  type BannerContent,
  type BannerDraft,
} from '../domain/banner'
import type { ContentError } from '../domain/contentError'
import { selectBanner } from '../state/contentSelectors'
import { BannerForm } from './BannerForm'
import { ContentImageField } from './ContentImageField'
import { BANNER_IMAGE_REQUIRED, BANNER_REASONS, contentErrorText } from './contentMessages'
import { BANNERS_PATH } from './contentRoute'
import { BLOCK_CLASS, SECTION_TITLE_CLASS } from './contentStyles'
import { PublicationSection } from './PublicationSection'
import { PublishedBlock } from './PublishedBlock'

export function BannerDetailScreen() {
  const canRead = useAppSelector(selectCanReadStorefront)
  const contextVersion = useAppSelector(selectTenantContextVersion)
  const params = useParams<{ bannerId?: string }>()
  const id = params.bannerId ?? ''
  if (!canRead) return <AccessDenied />
  return <Content key={`${contextVersion}:${id}`} id={id} />
}

function Content({ id }: { id: string }) {
  const dispatch = useAppDispatch()
  const load = useCallback(() => dispatch(loadBanner({ id })), [dispatch, id])
  const { loading, error, waiting, reload } = useLoad<ContentError>(load)
  const banner = useAppSelector((state) => selectBanner(state, id))?.data

  return (
    <section>
      <ScreenHeader title={banner?.draft.title ?? 'Banner'} />
      {loading && <Loading />}
      {error?.kind === 'not_found' && (
        <Missing
          message="Banner não encontrado."
          href={BANNERS_PATH}
          linkText="Voltar para os banners"
        />
      )}
      {error && error.kind !== 'not_found' && (
        <LoadFailure
          message={contentErrorText(error, {}, waiting)}
          disabled={waiting > 0}
          onRetry={reload}
        />
      )}
      {!loading && !error && banner && <Detail banner={banner} />}
    </section>
  )
}

const contentFields = (content: BannerContent) =>
  [
    ['Título', content.title],
    ['Subtítulo', content.subtitle],
    ['Destino', content.targetUrl],
  ] as const

function Detail({ banner }: { banner: Banner }) {
  const dispatch = useAppDispatch()
  const router = useRouter()
  const canManage = useAppSelector(selectCanManageContent)
  const timeZone = useAppSelector(selectStoreTimeZone)
  const save = useAction<ContentError>()
  const image = useAction<ContentError>()
  const [dirty, setDirty] = useState(false)
  const { id } = banner
  const publishedImage = banner.published?.image

  async function handleSave(draft: BannerDraft) {
    const result = await save.run<Banner>(() =>
      dispatch(saveBanner({ id, input: toBannerInput(draft) })),
    )
    return result.ok ? bannerDraftFrom(result.value) : null
  }

  async function imageError(call: () => PromiseLike<ThunkOutcome>) {
    const result = await image.run(call)
    return result.ok ? null : result.error
  }

  return (
    <>
      <PublicationSection
        resource={banner}
        unpublished={hasUnpublishedBannerChanges(banner)}
        blockedReason={
          !banner.hasImage
            ? BANNER_IMAGE_REQUIRED
            : dirty
              ? 'Salve as alterações antes de publicar.'
              : undefined
        }
        reasons={BANNER_REASONS}
        texts={{
          unpublishTitle: 'Retirar o banner da vitrine?',
          unpublishDescription: 'Ele deixa de aparecer na loja pública.',
          deleteTitle: 'Excluir o banner?',
          deleteDescription: 'A exclusão não pode ser desfeita.',
        }}
        onPublish={() => dispatch(publishBanner({ id }))}
        onSchedule={(schedule) => dispatch(scheduleBanner({ id, schedule }))}
        onUnpublish={() => dispatch(unpublishBanner({ id }))}
        onDelete={() => dispatch(deleteBanner({ id }))}
        onDeleted={() => router.push(BANNERS_PATH)}
      />
      <ContentImageField
        title="Imagem"
        alt="Imagem do rascunho do banner"
        source={{ owner: 'banner', id }}
        image={banner.draft.image}
        canManage={canManage}
        reasons={BANNER_REASONS}
        onUpload={(file) => imageError(() => dispatch(uploadBannerImage({ id, file })))}
        onRemove={() => imageError(() => dispatch(removeBannerImage({ id })))}
      />
      <section className={BLOCK_CLASS} aria-label="Rascunho">
        <h2 className={SECTION_TITLE_CLASS}>Rascunho</h2>
        {canManage ? (
          <BannerForm
            initial={bannerDraftFrom(banner)}
            message={save.error && contentErrorText(save.error, BANNER_REASONS, save.waiting)}
            busy={save.blocked}
            submitLabel="Salvar rascunho"
            inStore={banner.status !== 'draft'}
            onSave={handleSave}
            onDirtyChange={setDirty}
          />
        ) : (
          <ReadFields
            fields={[
              ['Posição', PLACEMENT_LABELS[banner.placement]],
              ['Ordem', String(banner.sortOrder)],
              ...contentFields(banner.draft),
            ]}
          />
        )}
      </section>
      <PublishedBlock>
        {banner.published && (
          <ReadFields
            fields={[
              ...contentFields(banner.published),
              // A imagem publicada não é baixada: o contrato só dá os metadados.
              [
                'Imagem',
                publishedImage
                  ? `Enviada em ${formatStoreUnix(publishedImage.uploadedAt, timeZone)}`
                  : 'Sem imagem',
              ],
            ]}
          />
        )}
      </PublishedBlock>
    </>
  )
}
