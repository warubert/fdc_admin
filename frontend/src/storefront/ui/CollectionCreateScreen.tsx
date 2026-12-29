'use client'

import { useRouter } from 'next/navigation'
import { selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { ScreenHeader } from '../../shared/ui/ScreenStates'
import { useAction } from '../../shared/ui/useAction'
import { isAmbiguous } from '../../shared/application/gatewayThunk'
import { AmbiguousCreation } from '../../content/ui/AmbiguousCreation'
import { BLOCK_CLASS } from '../../content/ui/contentStyles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { createCollection, loadCollections } from '../application/collectionThunks'
import {
  emptyCollectionDraft,
  toCollectionInput,
  type Collection,
  type CollectionDraft,
} from '../domain/collection'
import type { StorefrontError } from '../domain/publication'
import { selectCanManageContent, selectCanReadStorefront } from '../state/storefrontSelectors'
import { CollectionForm } from './CollectionForm'
import {
  COLLECTION_REASONS,
  COLLECTION_SLUG_TAKEN,
  storefrontText,
} from './storefrontContentMessages'
import { collectionPath, COLLECTIONS_PATH } from './storefrontRoute'

export function CollectionCreateScreen() {
  const canRead = useAppSelector(selectCanReadStorefront)
  const canManage = useAppSelector(selectCanManageContent)
  const contextVersion = useAppSelector(selectTenantContextVersion)
  if (!canRead || !canManage) return <AccessDenied />
  return <Content key={contextVersion} />
}

function Content() {
  const dispatch = useAppDispatch()
  const router = useRouter()
  const create = useAction<StorefrontError>()
  const taken = create.error?.reason === 'collection_slug_taken'

  async function save(draft: CollectionDraft) {
    const result = await create.run<Collection>(async () => {
      const outcome = await dispatch(createCollection(toCollectionInput(draft)))
      if (createCollection.rejected.match(outcome) && isAmbiguous(outcome.payload ?? null)) {
        await dispatch(loadCollections({ page: 1 }))
      }
      return outcome
    })
    if (!result.ok) return null
    router.push(collectionPath(result.value.id))
    return draft
  }

  // Depois de uma resposta ambígua, o envio só volta quando a pessoa confere a lista.
  const ambiguous = create.error !== null && isAmbiguous(create.error)
  const message =
    !create.error || taken ? null : isAmbiguous(create.error) ? (
      <AmbiguousCreation
        list="coleções"
        href={COLLECTIONS_PATH}
        linkText="Ir para a lista"
        onAcknowledge={create.clear}
      />
    ) : (
      storefrontText(create.error, COLLECTION_REASONS, create.waiting)
    )

  return (
    <section>
      <ScreenHeader title="Nova coleção" />
      <div className={BLOCK_CLASS}>
        <CollectionForm
          initial={emptyCollectionDraft()}
          slugError={taken ? COLLECTION_SLUG_TAKEN : undefined}
          message={message}
          busy={create.blocked || ambiguous}
          submitLabel="Criar coleção"
          onSave={save}
        />
      </div>
    </section>
  )
}
