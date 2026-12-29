'use client'

import { useParams, useRouter } from 'next/navigation'
import { useCallback, useState } from 'react'
import { selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { ReadFields } from '../../shared/ui/ReadFields'
import { LoadFailure, Loading, Missing, ScreenHeader } from '../../shared/ui/ScreenStates'
import { buttonClass, fieldHintClass, formErrorClass } from '../../shared/ui/styles'
import { useAction, type ThunkOutcome } from '../../shared/ui/useAction'
import { useLoad } from '../../shared/ui/useLoad'
import { ConfirmActionDialog } from '../../content/ui/ConfirmActionDialog'
import { BLOCK_CLASS } from '../../content/ui/contentStyles'
import { PublicationPanel } from '../../content/ui/PublicationPanel'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import {
  deleteCollection,
  loadCollection,
  publishCollection,
  saveCollection,
  unpublishCollection,
} from '../application/collectionThunks'
import {
  collectionDraftFrom,
  isCollectionSlugLocked,
  toCollectionInput,
  type Collection,
  type CollectionDraft,
} from '../domain/collection'
import type { StorefrontError } from '../domain/publication'
import {
  selectCanManageContent,
  selectCanReadStorefront,
  selectCollection,
  selectStoreTimeZone,
} from '../state/storefrontSelectors'
import { CollectionForm } from './CollectionForm'
import { CollectionProducts } from './CollectionProducts'
import {
  COLLECTION_REASONS,
  COLLECTION_SLUG_TAKEN,
  storefrontText,
} from './storefrontContentMessages'
import { COLLECTIONS_PATH } from './storefrontRoute'

export function CollectionDetailScreen() {
  const canRead = useAppSelector(selectCanReadStorefront)
  const contextVersion = useAppSelector(selectTenantContextVersion)
  const params = useParams<{ colecaoId?: string }>()
  const id = params.colecaoId ?? ''
  if (!canRead) return <AccessDenied />
  return <Content key={`${contextVersion}:${id}`} id={id} />
}

function Content({ id }: { id: string }) {
  const dispatch = useAppDispatch()
  const load = useCallback(() => dispatch(loadCollection({ id })), [dispatch, id])
  const { loading, error, waiting, reload } = useLoad<StorefrontError>(load)
  const collection = useAppSelector((state) => selectCollection(state, id))?.data

  return (
    <section>
      <ScreenHeader title={collection?.name ?? 'Coleção'} />
      {loading && <Loading />}
      {error?.kind === 'not_found' && (
        <Missing
          message="Coleção não encontrada."
          href={COLLECTIONS_PATH}
          linkText="Voltar para as coleções"
        />
      )}
      {error && error.kind !== 'not_found' && (
        <LoadFailure
          message={storefrontText(error, {}, waiting)}
          disabled={waiting > 0}
          onRetry={reload}
        />
      )}
      {!loading && !error && collection && <Detail collection={collection} />}
    </section>
  )
}

function Detail({ collection }: { collection: Collection }) {
  const dispatch = useAppDispatch()
  const router = useRouter()
  const canManage = useAppSelector(selectCanManageContent)
  const timeZone = useAppSelector(selectStoreTimeZone)
  const save = useAction<StorefrontError>()
  const status = useAction<StorefrontError>()
  const [dialog, setDialog] = useState<'unpublish' | 'delete' | null>(null)
  const { id } = collection
  const taken = save.error?.reason === 'collection_slug_taken'

  async function handleSave(draft: CollectionDraft) {
    const result = await save.run<Collection>(() =>
      dispatch(saveCollection({ id, input: toCollectionInput(draft) })),
    )
    return result.ok ? collectionDraftFrom(result.value) : null
  }

  const close = () => {
    setDialog(null)
    status.clear()
  }

  async function inDialog(call: () => PromiseLike<ThunkOutcome>, done: () => void) {
    const result = await status.run(call)
    if (result.ok) {
      done()
      return null
    }
    return result.error ? storefrontText(result.error, COLLECTION_REASONS) : null
  }

  return (
    <>
      <PublicationPanel
        status={collection.status}
        timeZone={timeZone}
        canManage={canManage}
        publishedAt={collection.trail.publishedAt}
        unpublishedAt={collection.trail.unpublishedAt}
        busy={status.blocked}
        onPublish={() => void status.run(() => dispatch(publishCollection({ id })))}
        onUnpublish={() => {
          status.clear()
          setDialog('unpublish')
        }}
      />
      <p className={`mt-2 ${fieldHintClass}`}>
        As alterações da coleção valem na hora, sem rascunho.
      </p>
      {dialog === null && status.error && (
        <p className={formErrorClass} role="alert">
          {storefrontText(status.error, COLLECTION_REASONS, status.waiting)}
        </p>
      )}
      <div className={BLOCK_CLASS}>
        {canManage ? (
          <CollectionForm
            initial={collectionDraftFrom(collection)}
            slugLocked={isCollectionSlugLocked(collection)}
            slugError={taken ? COLLECTION_SLUG_TAKEN : undefined}
            message={
              save.error && !taken
                ? storefrontText(save.error, COLLECTION_REASONS, save.waiting)
                : null
            }
            busy={save.blocked}
            submitLabel="Salvar"
            onSave={handleSave}
          />
        ) : (
          <ReadFields
            fields={[
              ['Nome', collection.name],
              ['Endereço', `/${collection.slug}`],
              ['Descrição', collection.description],
            ]}
          />
        )}
      </div>
      <CollectionProducts collection={collection} />
      {canManage && (
        <button
          type="button"
          className={`mt-8 ${buttonClass({ variant: 'danger' })}`}
          disabled={status.blocked}
          onClick={() => {
            status.clear()
            setDialog('delete')
          }}
        >
          Excluir coleção…
        </button>
      )}
      {dialog === 'unpublish' && (
        <ConfirmActionDialog
          title="Retirar a coleção da vitrine?"
          description="Ela deixa de aparecer na loja pública."
          confirmLabel="Retirar"
          onClose={close}
          onConfirm={() => inDialog(() => dispatch(unpublishCollection({ id })), close)}
        />
      )}
      {dialog === 'delete' && (
        <ConfirmActionDialog
          title="Excluir a coleção?"
          description="A exclusão não pode ser desfeita."
          confirmLabel="Excluir"
          onClose={close}
          onConfirm={() =>
            inDialog(
              () => dispatch(deleteCollection({ id })),
              () => router.push(COLLECTIONS_PATH),
            )
          }
        />
      )}
    </>
  )
}
