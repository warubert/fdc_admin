'use client'

import { useCallback, useState } from 'react'
import { selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { formatStoreUnix } from '../../shared/domain/storeTime'
import { ReadFields } from '../../shared/ui/ReadFields'
import { LoadFailure, Loading, ScreenHeader } from '../../shared/ui/ScreenStates'
import { formErrorClass } from '../../shared/ui/styles'
import { useAction } from '../../shared/ui/useAction'
import { useLoad } from '../../shared/ui/useLoad'
import {
  selectCanManageContent,
  selectCanReadStorefront,
  selectStoreTimeZone,
} from '../../storefront/state/storefrontSelectors'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import {
  loadStoreInformation,
  publishStoreInformation,
  removeLogo,
  saveStoreInformation,
  uploadLogo,
} from '../application/storeInformationThunks'
import type { ContentError } from '../domain/contentError'
import { hasUnpublishedChanges } from '../domain/contentDiff'
import {
  draftFrom,
  type StoreInformation,
  type StoreInformationInput,
  type StoreInformationView,
} from '../domain/storeInformation'
import { selectStoreInformation } from '../state/contentSelectors'
import { ContentImageField } from './ContentImageField'
import { contentErrorText, INFORMATION_REASONS, LOGO_REASONS } from './contentMessages'
import { BLOCK_CLASS, SECTION_TITLE_CLASS } from './contentStyles'
import { PublicationPanel } from './PublicationPanel'
import { PublishedBlock } from './PublishedBlock'
import { StoreInformationForm } from './StoreInformationForm'
import { INFORMATION_FIELDS } from './storeInformationFields'

/** `/vitrine/informacoes`: rascunho, logo e versão publicada. */
export function StoreInformationScreen() {
  const canRead = useAppSelector(selectCanReadStorefront)
  // A cada troca de loja a tela recomeça: formulário e imagens da anterior são descartados.
  const contextVersion = useAppSelector(selectTenantContextVersion)
  if (!canRead) return <AccessDenied />
  return <Content key={contextVersion} />
}

function Content() {
  const dispatch = useAppDispatch()
  const load = useCallback(() => dispatch(loadStoreInformation()), [dispatch])
  const { loading, error, waiting, reload } = useLoad<ContentError>(load)
  const view = useAppSelector(selectStoreInformation).data

  return (
    <section>
      <ScreenHeader title="Informações da loja" />
      {loading && <Loading />}
      {error && (
        <LoadFailure
          message={contentErrorText(error, {}, waiting)}
          disabled={waiting > 0}
          onRetry={reload}
        />
      )}
      {!loading && !error && view && <Information view={view} />}
    </section>
  )
}

function Information({ view }: { view: StoreInformationView }) {
  const dispatch = useAppDispatch()
  const canManage = useAppSelector(selectCanManageContent)
  const timeZone = useAppSelector(selectStoreTimeZone)
  const save = useAction<ContentError>()
  const publish = useAction<ContentError>()
  const [dirty, setDirty] = useState(false)

  async function handleSave(input: StoreInformationInput) {
    const result = await save.run<StoreInformationView>(() => dispatch(saveStoreInformation(input)))
    return result.ok ? result.value.draft : null
  }

  const imageError = async (action: () => ReturnType<typeof save.run>) => {
    const result = await action()
    return result.ok ? null : result.error
  }
  const image = useAction<ContentError>()

  return (
    <>
      <PublicationPanel
        status={view.published ? 'published' : 'draft'}
        timeZone={timeZone}
        canManage={canManage}
        publishedAt={view.publishedAt}
        unpublished={hasUnpublishedChanges(view)}
        alwaysPublishable
        busy={publish.blocked}
        blockedReason={dirty ? 'Salve as alterações antes de publicar.' : undefined}
        onPublish={
          view.draft ? () => void publish.run(() => dispatch(publishStoreInformation())) : undefined
        }
      />
      {publish.error && (
        <p className={formErrorClass} role="alert">
          {contentErrorText(publish.error, INFORMATION_REASONS, publish.waiting)}
        </p>
      )}
      <section className={BLOCK_CLASS} aria-label="Rascunho">
        <h2 className={SECTION_TITLE_CLASS}>Rascunho</h2>
        {canManage ? (
          <StoreInformationForm
            saved={view.draft}
            busy={save.blocked}
            message={save.error && contentErrorText(save.error, {}, save.waiting)}
            onSave={handleSave}
            onDirtyChange={setDirty}
          />
        ) : view.draft ? (
          <Summary info={view.draft} />
        ) : (
          <p>Nenhum rascunho salvo.</p>
        )}
      </section>
      <ContentImageField
        title="Logo"
        alt="Logo do rascunho"
        source={{ owner: 'logo' }}
        image={view.draft?.logo ?? null}
        canManage={canManage}
        unavailable={view.draft ? undefined : 'Salve o rascunho antes de enviar o logo.'}
        reasons={LOGO_REASONS}
        onUpload={(file) => imageError(() => image.run(() => dispatch(uploadLogo(file))))}
        onRemove={() => imageError(() => image.run(() => dispatch(removeLogo())))}
      />
      <PublishedBlock>
        {view.published && <Summary info={view.published} timeZone={timeZone} />}
      </PublishedBlock>
    </>
  )
}

/** Os mesmos campos do formulário, em leitura; com `timeZone`, inclui o logo publicado. */
function Summary({ info, timeZone }: { info: StoreInformation; timeZone?: string }) {
  const values = draftFrom(info)
  const fields = INFORMATION_FIELDS.flatMap((group) => group.fields).map(
    ({ key, label }) => [label, values[key]] as const,
  )
  // A imagem publicada não é baixada: o contrato só dá os metadados.
  const logo = info.logo
    ? timeZone && `Enviado em ${formatStoreUnix(info.logo.uploadedAt, timeZone)}`
    : 'Sem logo'
  return <ReadFields fields={logo ? [...fields, ['Logo', logo]] : fields} />
}
