'use client'

import { useParams, useRouter } from 'next/navigation'
import { useCallback, useState } from 'react'
import { selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { ReadFields } from '../../shared/ui/ReadFields'
import { LoadFailure, Loading, Missing, ScreenHeader } from '../../shared/ui/ScreenStates'
import { useAction } from '../../shared/ui/useAction'
import { useLoad } from '../../shared/ui/useLoad'
import {
  selectCanManageContent,
  selectCanReadStorefront,
} from '../../storefront/state/storefrontSelectors'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import {
  deletePage,
  loadPage,
  publishPage,
  savePage,
  schedulePage,
  unpublishPage,
} from '../application/pageThunks'
import type { ContentError } from '../domain/contentError'
import {
  hasUnpublishedPageChanges,
  isSlugLocked,
  pageDraftFrom,
  toPageInput,
  type Page,
  type PageContent,
  type PageDraft,
} from '../domain/page'
import { selectPage } from '../state/contentSelectors'
import { contentErrorText, PAGE_REASONS, SLUG_TAKEN } from './contentMessages'
import { PAGES_PATH } from './contentRoute'
import { BLOCK_CLASS, SECTION_TITLE_CLASS } from './contentStyles'
import { PageForm } from './PageForm'
import { PublicationSection } from './PublicationSection'
import { PublishedBlock } from './PublishedBlock'

export function PageDetailScreen() {
  const canRead = useAppSelector(selectCanReadStorefront)
  const contextVersion = useAppSelector(selectTenantContextVersion)
  const params = useParams<{ paginaId?: string }>()
  const id = params.paginaId ?? ''
  if (!canRead) return <AccessDenied />
  return <Content key={`${contextVersion}:${id}`} id={id} />
}

function Content({ id }: { id: string }) {
  const dispatch = useAppDispatch()
  const load = useCallback(() => dispatch(loadPage({ id })), [dispatch, id])
  const { loading, error, waiting, reload } = useLoad<ContentError>(load)
  const page = useAppSelector((state) => selectPage(state, id))?.data

  return (
    <section>
      <ScreenHeader title={page?.draft.title ?? 'Página'} />
      {loading && <Loading />}
      {error?.kind === 'not_found' && (
        <Missing
          message="Página não encontrada."
          href={PAGES_PATH}
          linkText="Voltar para as páginas"
        />
      )}
      {error && error.kind !== 'not_found' && (
        <LoadFailure
          message={contentErrorText(error, {}, waiting)}
          disabled={waiting > 0}
          onRetry={reload}
        />
      )}
      {!loading && !error && page && <Detail page={page} />}
    </section>
  )
}

const contentFields = (content: PageContent) =>
  [
    ['Título', content.title],
    ['Conteúdo', content.body],
    ['Mostrar no menu', content.showInMenu ? 'Sim' : 'Não'],
    ['Título para buscadores', content.seo.title],
    ['Descrição para buscadores', content.seo.description],
  ] as const

function Detail({ page }: { page: Page }) {
  const dispatch = useAppDispatch()
  const router = useRouter()
  const canManage = useAppSelector(selectCanManageContent)
  const save = useAction<ContentError>()
  const [dirty, setDirty] = useState(false)
  const { id } = page
  const taken = save.error?.reason === 'page_slug_taken'

  async function handleSave(draft: PageDraft) {
    const result = await save.run<Page>(() => dispatch(savePage({ id, input: toPageInput(draft) })))
    return result.ok ? pageDraftFrom(result.value) : null
  }

  return (
    <>
      <PublicationSection
        resource={page}
        unpublished={hasUnpublishedPageChanges(page)}
        blockedReason={dirty ? 'Salve as alterações antes de publicar.' : undefined}
        reasons={PAGE_REASONS}
        texts={{
          unpublishTitle: 'Retirar a página da vitrine?',
          unpublishDescription: 'Ela deixa de aparecer na loja pública.',
          deleteTitle: 'Excluir a página?',
          deleteDescription: 'A exclusão não pode ser desfeita.',
        }}
        onPublish={() => dispatch(publishPage({ id }))}
        onSchedule={(schedule) => dispatch(schedulePage({ id, schedule }))}
        onUnpublish={() => dispatch(unpublishPage({ id }))}
        onDelete={() => dispatch(deletePage({ id }))}
        onDeleted={() => router.push(PAGES_PATH)}
      />
      <section className={BLOCK_CLASS} aria-label="Rascunho">
        <h2 className={SECTION_TITLE_CLASS}>Rascunho</h2>
        {canManage ? (
          <PageForm
            initial={pageDraftFrom(page)}
            slugLocked={isSlugLocked(page)}
            slugError={taken ? SLUG_TAKEN : undefined}
            message={
              save.error && !taken ? contentErrorText(save.error, PAGE_REASONS, save.waiting) : null
            }
            busy={save.blocked}
            submitLabel="Salvar rascunho"
            onSave={handleSave}
            onDirtyChange={setDirty}
          />
        ) : (
          <ReadFields fields={[['Endereço', `/${page.slug}`], ...contentFields(page.draft)]} />
        )}
      </section>
      <PublishedBlock>
        {page.published && <ReadFields fields={contentFields(page.published)} />}
      </PublishedBlock>
    </>
  )
}
