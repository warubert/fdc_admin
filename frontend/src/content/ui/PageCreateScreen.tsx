'use client'

import { useRouter } from 'next/navigation'
import { selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { ScreenHeader } from '../../shared/ui/ScreenStates'
import { useAction } from '../../shared/ui/useAction'
import {
  selectCanManageContent,
  selectCanReadStorefront,
} from '../../storefront/state/storefrontSelectors'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { createPage, loadPages } from '../application/pageThunks'
import type { ContentError } from '../domain/contentError'
import { emptyPageDraft, toPageInput, type Page, type PageDraft } from '../domain/page'
import { isAmbiguous } from '../../shared/application/gatewayThunk'
import { AmbiguousCreation } from './AmbiguousCreation'
import { contentErrorText, PAGE_REASONS, SLUG_TAKEN } from './contentMessages'
import { pagePath, PAGES_PATH } from './contentRoute'
import { BLOCK_CLASS } from './contentStyles'
import { PageForm } from './PageForm'

export function PageCreateScreen() {
  const canRead = useAppSelector(selectCanReadStorefront)
  const canManage = useAppSelector(selectCanManageContent)
  const contextVersion = useAppSelector(selectTenantContextVersion)
  if (!canRead || !canManage) return <AccessDenied />
  return <Content key={contextVersion} />
}

function Content() {
  const dispatch = useAppDispatch()
  const router = useRouter()
  const create = useAction<ContentError>()
  const taken = create.error?.reason === 'page_slug_taken'

  async function save(draft: PageDraft) {
    const result = await create.run<Page>(async () => {
      const outcome = await dispatch(createPage(toPageInput(draft)))
      // Resposta ambígua: a lista é relida antes de o envio voltar a ser oferecido.
      if (createPage.rejected.match(outcome) && isAmbiguous(outcome.payload ?? null)) {
        await dispatch(loadPages({ page: 1 }))
      }
      return outcome
    })
    if (!result.ok) return null
    router.push(pagePath(result.value.id))
    return draft
  }

  // Depois de uma resposta ambígua, o envio só volta quando a pessoa confere a lista.
  const ambiguous = create.error !== null && isAmbiguous(create.error)
  const message =
    !create.error || taken ? null : isAmbiguous(create.error) ? (
      <AmbiguousCreation
        list="páginas"
        href={PAGES_PATH}
        linkText="Ir para a lista"
        onAcknowledge={create.clear}
      />
    ) : (
      contentErrorText(create.error, PAGE_REASONS, create.waiting)
    )

  return (
    <section>
      <ScreenHeader title="Nova página" />
      <div className={BLOCK_CLASS}>
        <PageForm
          initial={emptyPageDraft()}
          slugError={taken ? SLUG_TAKEN : undefined}
          message={message}
          busy={create.blocked || ambiguous}
          submitLabel="Criar página"
          onSave={save}
        />
      </div>
    </section>
  )
}
