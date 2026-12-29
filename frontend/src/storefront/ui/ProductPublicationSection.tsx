'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { CATALOG_MESSAGE_CLASS, SECTION_TITLE_CLASS } from '../../catalog/ui/catalogStyles'
import { selectIsAuthenticated, selectIsSwitchingTenant } from '../../identity/state/selectors'
import { formatUnixDateTime } from '../../shared/domain/dateTime'
import { buttonClass, formErrorClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { loadPublication, publishProduct } from '../application/publicationThunks'
import {
  canOfferPublish,
  canOfferUnpublish,
  publicationView,
  type ProductPublication,
  type PublicationCatalogStatus,
  type PublicationView,
} from '../domain/publication'
import { selectCanManageStorefront, selectProductPublication } from '../state/storefrontSelectors'
import { PUBLISH_SUCCESS, storefrontErrorMessage, UNPUBLISH_SUCCESS } from './storefrontMessages'
import { UnpublishDialog } from './UnpublishDialog'

export interface ProductPublicationSectionProps {
  productId: string
  productName: string
  /** Estado no catálogo exibido na página: quando muda, a publicação é relida (FR-006). */
  catalogStatus: PublicationCatalogStatus
  /** Aviso de sucesso na região de status da página; `''` limpa o anterior. */
  onStatus: (message: string) => void
}

const VIEW_TITLES: Record<PublicationView, string> = {
  not_published: 'Não publicado',
  visible: 'Publicado e visível',
  hidden: 'Publicado, mas oculto na loja',
}

function explanation(publication: ProductPublication): string | null {
  const view = publicationView(publication)
  if (view === 'visible') return null
  if (view === 'hidden')
    return 'O produto não está ativo no catálogo; volta a aparecer quando for ativado.'
  return publication.catalogStatus === 'active'
    ? 'O produto não aparece na loja pública.'
    : 'Só um produto ativo pode ser publicado.'
}

/** Seção "Vitrine" da página do produto; só é montada com `storefront.content.read`. */
export function ProductPublicationSection({
  productId,
  productName,
  catalogStatus,
  onStatus,
}: ProductPublicationSectionProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const canManage = useAppSelector(selectCanManageStorefront)
  const switching = useAppSelector(selectIsSwitchingTenant)
  const publication = useAppSelector((state) => selectProductPublication(state, productId))
  const [submitting, setSubmitting] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const submittingRef = useRef(false)
  const titleRef = useRef<HTMLHeadingElement>(null)

  const reload = useCallback(() => {
    void dispatch(loadPublication({ productId }))
  }, [dispatch, productId])

  useEffect(() => {
    if (!switching) reload()
  }, [switching, reload, catalogStatus])

  async function handlePublish() {
    if (submittingRef.current || switching) return
    submittingRef.current = true
    setSubmitting(true)
    setMessage(null)
    onStatus('')
    const result = await dispatch(publishProduct({ productId }))
    submittingRef.current = false
    setSubmitting(false)
    if (publishProduct.fulfilled.match(result)) {
      onStatus(PUBLISH_SUCCESS)
      titleRef.current?.focus()
      return
    }
    // Resposta de outra loja ou de uma sessão encerrada: nada a mostrar aqui.
    if (result.meta.discarded || !result.payload) return
    const error = result.payload
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    setMessage(storefrontErrorMessage(error))
    if (error.kind === 'conflict') reload()
  }

  const openConfirmation = () => {
    setMessage(null)
    onStatus('')
    setConfirming(true)
  }
  const handleUnpublished = () => {
    setConfirming(false)
    onStatus(UNPUBLISH_SUCCESS)
  }
  const handleRefused = (text: string) => {
    setConfirming(false)
    setMessage(text)
    reload()
  }

  const data = publication?.data ?? null
  const loading = !publication || publication.status === 'loading'
  const failed = publication?.status === 'failed'
  const busy = loading || submitting || switching

  let content: ReactNode
  if (failed) {
    content = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">{storefrontErrorMessage(publication.error ?? { kind: 'unexpected' })}</p>
        <button type="button" className={buttonClass()} disabled={switching} onClick={reload}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (!data) {
    content = <p className={CATALOG_MESSAGE_CLASS}>Carregando o estado na vitrine…</p>
  } else {
    const text = explanation(data)
    content = (
      <div className={CATALOG_MESSAGE_CLASS} aria-busy={loading || undefined}>
        <p className="font-bold text-ink">{VIEW_TITLES[publicationView(data)]}</p>
        {text && <p>{text}</p>}
        {data.publishedAt !== null && data.published && (
          <p>Publicado em {formatUnixDateTime(data.publishedAt)}.</p>
        )}
        {canManage && canOfferPublish(data) && (
          <button
            type="button"
            className={buttonClass({ variant: 'primary' })}
            disabled={busy}
            aria-busy={submitting || undefined}
            onClick={() => void handlePublish()}
          >
            Publicar na vitrine
          </button>
        )}
        {canManage && canOfferUnpublish(data) && (
          <button
            type="button"
            className={buttonClass()}
            disabled={busy}
            onClick={openConfirmation}
          >
            Retirar da vitrine
          </button>
        )}
      </div>
    )
  }

  return (
    <section className="mt-8" aria-labelledby="vitrine-titulo">
      <h2 id="vitrine-titulo" ref={titleRef} tabIndex={-1} className={SECTION_TITLE_CLASS}>
        Vitrine
      </h2>
      {message && (
        <p className={`mt-4 ${formErrorClass}`} role="alert">
          {message}
        </p>
      )}
      {content}
      {confirming && (
        <UnpublishDialog
          productId={productId}
          productName={productName}
          onClose={() => setConfirming(false)}
          onDone={handleUnpublished}
          onRefused={handleRefused}
          returnFocusFallback={() => titleRef.current}
        />
      )}
    </section>
  )
}
