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
import { createBanner } from '../application/bannerThunks'
import { emptyBannerDraft, toBannerInput, type Banner, type BannerDraft } from '../domain/banner'
import type { ContentError } from '../domain/contentError'
import { isAmbiguous } from '../../shared/application/gatewayThunk'
import { AmbiguousCreation } from './AmbiguousCreation'
import { BannerForm } from './BannerForm'
import { BANNER_REASONS, contentErrorText } from './contentMessages'
import { bannerPath, BANNERS_PATH } from './contentRoute'
import { BLOCK_CLASS } from './contentStyles'

export function BannerCreateScreen() {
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

  async function save(draft: BannerDraft) {
    const result = await create.run<Banner>(() => dispatch(createBanner(toBannerInput(draft))))
    if (!result.ok) return null
    router.push(bannerPath(result.value.id))
    return draft
  }

  // Depois de uma resposta ambígua, o envio só volta quando a pessoa confere a lista.
  const ambiguous = create.error !== null && isAmbiguous(create.error)
  const message = !create.error ? null : isAmbiguous(create.error) ? (
    <AmbiguousCreation
      list="banners"
      href={BANNERS_PATH}
      linkText="Ir para a lista"
      onAcknowledge={create.clear}
    />
  ) : (
    contentErrorText(create.error, BANNER_REASONS, create.waiting)
  )

  return (
    <section>
      <ScreenHeader title="Novo banner" />
      <div className={BLOCK_CLASS}>
        <BannerForm
          initial={emptyBannerDraft()}
          message={message}
          busy={create.blocked || ambiguous}
          submitLabel="Criar banner"
          onSave={save}
        />
      </div>
    </section>
  )
}
