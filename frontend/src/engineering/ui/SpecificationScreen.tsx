'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react'
import { formatVariantOptions, variantStatusLabel } from '../../catalog/domain/variant'
import { selectProductsBackHref } from '../../catalog/state/productSelectors'
import { CATALOG_STATUS_CLASS, STATUS_BADGE_CLASS } from '../../catalog/ui/catalogStyles'
import { ListPagination } from '../../catalog/ui/ListPagination'
import { productErrorMessage } from '../../catalog/ui/productMessages'
import { productHref } from '../../catalog/ui/productsRoute'
import { parsePageParam } from '../../catalog/domain/listPagination'
import { AccessDenied } from '../../identity/ui/Notices'
import { buttonClass, eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadCurrentVersion, loadVersionPage } from '../application/specificationThunks'
import { canCreateVersion } from '../domain/specification'
import { SPECIFICATION_PAGE_SIZE } from '../domain/specificationPagination'
import { specificationNoticeShown } from '../state/specificationsSlice'
import {
  selectCanManageSpecifications,
  selectCanReadSpecifications,
  selectCurrentVersion,
  selectSpecificationNotice,
  selectVersionList,
} from '../state/specificationSelectors'
import { CopyVersionDialog } from './CopyVersionDialog'
import { CreateVersionDialog } from './CreateVersionDialog'
import { CurrentVersionSummary } from './CurrentVersionSummary'
import {
  ENGINEERING_ACTIONS_CLASS,
  ENGINEERING_MESSAGE_CLASS,
  ENGINEERING_NOTE_CLASS,
  ENGINEERING_SECTION_TITLE_CLASS,
} from './engineeringStyles'
import { engineeringErrorMessage, VARIANT_UNAVAILABLE } from './specificationMessages'
import { specificationHref, versionHref } from './specificationRoute'
import { useLeaveAfterTenantSwitch } from './useLeaveAfterTenantSwitch'
import { useVariantContext } from './useVariantContext'
import { VersionTable } from './VersionTable'

type DialogState = 'empty' | 'copy' | null

/** Ficha técnica da variante (`/produtos/{id}/variantes/{vid}/ficha-tecnica`; contracts/ui-engineering.md). */
export function SpecificationScreen() {
  const canRead = useAppSelector(selectCanReadSpecifications)
  // Fica fora da verificação de permissão: a nova loja pode não dar leitura de ficha, e a página
  // ainda precisa voltar à lista de produtos.
  const leftRef = useLeaveAfterTenantSwitch()
  if (!canRead) return <AccessDenied />
  return <SpecificationContent leftRef={leftRef} />
}

function SpecificationContent({ leftRef }: { leftRef: RefObject<boolean> }) {
  const context = useVariantContext(leftRef)
  const { productId, variantId, blocked, product, variant } = context
  const dispatch = useAppDispatch()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { page, normalized } = parsePageParam(searchParams.get('pagina'))
  const backHref = useAppSelector(selectProductsBackHref)
  const list = useAppSelector(selectVersionList)
  const current = useAppSelector(selectCurrentVersion)
  const notice = useAppSelector(selectSpecificationNotice)
  const canManage = useAppSelector(selectCanManageSpecifications)
  const [listReloads, setListReloads] = useState(0)
  const [currentReloads, setCurrentReloads] = useState(0)
  const [dialog, setDialog] = useState<DialogState>(null)
  const [status, setStatus] = useState('')
  const emptyRef = useRef<HTMLButtonElement>(null)
  const unavailableTitleRef = useRef<HTMLHeadingElement>(null)
  const currentTitleId = useId()
  const versionsTitleId = useId()

  useEffect(() => {
    if (normalized && !blocked) router.replace(specificationHref(productId, variantId))
  }, [normalized, blocked, router, productId, variantId])

  // Aviso entregue pela página da versão (rascunho excluído): mostrado uma única vez. O texto é
  // ajustado durante a renderização e só a limpeza do aviso no store fica no efeito.
  const [handledNotice, setHandledNotice] = useState<typeof notice>(null)
  if (notice !== handledNotice) {
    setHandledNotice(notice)
    if (notice === 'draft_deleted') setStatus('Rascunho excluído.')
  }
  useEffect(() => {
    if (notice === 'draft_deleted') dispatch(specificationNoticeShown())
  }, [notice, dispatch])

  // Lista e vigente só depois de a variante ser localizada; recarregam quando uma escrita as
  // deixa obsoletas (estado `idle` com a variante da página).
  const found = variant !== null
  const listStale = list.variantId === variantId && list.status === 'idle'
  const currentStale = current.variantId === variantId && current.status === 'idle'
  useEffect(() => {
    if (!found || blocked || leftRef.current) return
    void dispatch(loadVersionPage({ variantId, page }))
  }, [found, blocked, dispatch, variantId, page, listReloads, listStale, leftRef])
  useEffect(() => {
    if (!found || blocked || leftRef.current) return
    void dispatch(loadCurrentVersion({ variantId }))
  }, [found, blocked, dispatch, variantId, currentReloads, currentStale, leftRef])

  const listMine = list.variantId === variantId
  const currentMine = current.variantId === variantId
  const currentId = currentMine ? (current.version?.id ?? null) : null
  const items = listMine && list.page === page ? list.items : []

  let body: ReactNode = null
  if (context.gone) {
    body = <VariantUnavailable backHref={backHref} titleRef={unavailableTitleRef} />
  } else if (context.failure) {
    body = (
      <div className={ENGINEERING_MESSAGE_CLASS}>
        <p role="alert">{productErrorMessage('query', context.failure).text}</p>
        <button type="button" className={buttonClass()} onClick={context.reload}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (variant && product) {
    const availability = canCreateVersion(variant.status, listMine ? list.items : [])
    const openDraft = items.find((item) => item.status === 'draft')
    body = (
      <>
        <header className="flex flex-col gap-4 border-b border-line pb-6">
          <Link href={productHref(productId)} className={textLinkClass}>
            <ArrowLeft size={16} aria-hidden="true" />
            Voltar ao produto
          </Link>
          <div className="flex min-w-0 flex-col gap-2">
            <p className={eyebrowClass}>FICHA TÉCNICA</p>
            <h1 tabIndex={-1} className={`${pageTitleClass} wrap-anywhere`}>
              {variant.sku}
            </h1>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
              <span className="wrap-anywhere">{product.name}</span>
              {variant.options.length > 0 && <span>{formatVariantOptions(variant.options)}</span>}
              <span className={STATUS_BADGE_CLASS}>{variantStatusLabel(variant.status)}</span>
            </p>
          </div>
        </header>

        <section className="mt-6" aria-labelledby={currentTitleId}>
          <h2 id={currentTitleId} className={ENGINEERING_SECTION_TITLE_CLASS}>
            Versão vigente
          </h2>
          <CurrentSection
            productId={productId}
            loading={!currentMine || current.status === 'idle' || current.status === 'loading'}
            failedError={currentMine && current.status === 'failed' ? current.error : null}
            version={currentMine ? current.version : undefined}
            onRetry={() => setCurrentReloads((count) => count + 1)}
          />
        </section>

        <section className="mt-8" aria-labelledby={versionsTitleId}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id={versionsTitleId} className={ENGINEERING_SECTION_TITLE_CLASS}>
              Versões
            </h2>
            {canManage && availability === 'ok' && (
              <div className={ENGINEERING_ACTIONS_CLASS}>
                <button
                  ref={emptyRef}
                  type="button"
                  className={buttonClass({ variant: 'primary' })}
                  onClick={() => {
                    setStatus('')
                    setDialog('empty')
                  }}
                >
                  Novo rascunho vazio
                </button>
                <button
                  type="button"
                  className={buttonClass()}
                  onClick={() => {
                    setStatus('')
                    setDialog('copy')
                  }}
                >
                  Copiar de outra variante
                </button>
              </div>
            )}
          </div>
          {canManage && availability === 'archived' && (
            <p className={`mt-3 ${ENGINEERING_NOTE_CLASS}`}>
              Variante arquivada não recebe nova versão.
            </p>
          )}
          {canManage && availability === 'draft_open' && (
            <p className={`mt-3 flex flex-wrap items-center gap-x-3 ${ENGINEERING_NOTE_CLASS}`}>
              <span>Já existe um rascunho aberto.</span>
              {openDraft && (
                <Link
                  href={versionHref(productId, variantId, openDraft.id)}
                  className={textLinkClass}
                >
                  Abrir o rascunho (versão {openDraft.versionNumber})
                </Link>
              )}
            </p>
          )}
          <VersionsSection
            productId={productId}
            variantId={variantId}
            currentId={currentId}
            page={page}
            loading={!listMine || list.status === 'idle' || list.status === 'loading'}
            failedError={listMine && list.status === 'failed' ? list.error : null}
            items={items}
            onNavigate={(next) => router.push(specificationHref(productId, variantId, next))}
            onRetry={() => setListReloads((count) => count + 1)}
          />
        </section>

        {dialog === 'empty' && (
          <CreateVersionDialog
            variantId={variantId}
            sourceVersionId={null}
            title="Novo rascunho vazio"
            onClose={() => setDialog(null)}
            onCreated={(versionId) => router.push(versionHref(productId, variantId, versionId))}
            onRefresh={() => setListReloads((count) => count + 1)}
            returnFocusFallback={() => emptyRef.current}
          />
        )}
        {dialog === 'copy' && (
          <CopyVersionDialog
            variantId={variantId}
            onClose={() => setDialog(null)}
            onCreated={(versionId) => router.push(versionHref(productId, variantId, versionId))}
            onRefresh={() => setListReloads((count) => count + 1)}
            returnFocusFallback={() => emptyRef.current}
          />
        )}
      </>
    )
  }

  const waiting = !context.gone && !context.failure && !(variant && product)
  return (
    <section>
      {body}
      <p
        className={status ? CATALOG_STATUS_CLASS : ENGINEERING_MESSAGE_CLASS}
        role="status"
        aria-live="polite"
      >
        {status || (waiting ? 'Carregando…' : '')}
      </p>
    </section>
  )
}

function CurrentSection({
  productId,
  loading,
  failedError,
  version,
  onRetry,
}: {
  productId: string
  loading: boolean
  failedError: Parameters<typeof engineeringErrorMessage>[1] | null
  version: Parameters<typeof CurrentVersionSummary>[0]['version'] | null | undefined
  onRetry: () => void
}) {
  if (failedError && version === undefined) {
    return (
      <div className={ENGINEERING_MESSAGE_CLASS}>
        <p role="alert">{engineeringErrorMessage('query', failedError).text}</p>
        <button
          type="button"
          className={buttonClass()}
          aria-label="Tentar de novo: versão vigente"
          onClick={onRetry}
        >
          Tentar de novo
        </button>
      </div>
    )
  }
  if (version === undefined) {
    return (
      <p className={ENGINEERING_MESSAGE_CLASS} aria-busy={loading ? true : undefined}>
        Carregando ficha técnica…
      </p>
    )
  }
  if (version === null) {
    return (
      <p className={ENGINEERING_MESSAGE_CLASS}>
        Esta variante não tem ficha técnica vigente. Ela continua podendo ser vendida.
      </p>
    )
  }
  return <CurrentVersionSummary version={version} productId={productId} />
}

function VersionsSection({
  productId,
  variantId,
  currentId,
  page,
  loading,
  failedError,
  items,
  onNavigate,
  onRetry,
}: {
  productId: string
  variantId: string
  currentId: string | null
  page: number
  loading: boolean
  failedError: Parameters<typeof engineeringErrorMessage>[1] | null
  items: Parameters<typeof VersionTable>[0]['items']
  onNavigate: (page: number) => void
  onRetry: () => void
}) {
  if (failedError) {
    return (
      <div className={ENGINEERING_MESSAGE_CLASS}>
        <p role="alert">{engineeringErrorMessage('query', failedError).text}</p>
        <button
          type="button"
          className={buttonClass()}
          aria-label="Tentar de novo: versões"
          onClick={onRetry}
        >
          Tentar de novo
        </button>
      </div>
    )
  }
  if (loading && items.length === 0) {
    return <p className={ENGINEERING_MESSAGE_CLASS}>Carregando versões…</p>
  }
  if (items.length === 0) {
    return page > 1 ? (
      <div className={ENGINEERING_MESSAGE_CLASS}>
        <p>Não há mais versões.</p>
        <button type="button" className={textLinkClass} onClick={() => onNavigate(1)}>
          Ir para a primeira página
        </button>
      </div>
    ) : (
      <p className={ENGINEERING_MESSAGE_CLASS}>Nenhuma versão cadastrada.</p>
    )
  }
  return (
    <>
      <div className="mt-4">
        <VersionTable
          items={items}
          productId={productId}
          variantId={variantId}
          currentId={currentId}
        />
      </div>
      <ListPagination
        label="Paginação das versões"
        page={page}
        itemCount={items.length}
        pageSize={SPECIFICATION_PAGE_SIZE}
        loading={loading}
        onNavigate={onNavigate}
      />
    </>
  )
}

/** Identificador inválido, produto `404` ou variante não localizada: mensagem neutra. */
function VariantUnavailable({
  backHref,
  titleRef,
}: {
  backHref: string
  titleRef: RefObject<HTMLHeadingElement | null>
}) {
  return (
    <div className="flex flex-col gap-4">
      <h1 ref={titleRef} tabIndex={-1} className={pageTitleClass}>
        {VARIANT_UNAVAILABLE}
      </h1>
      <Link href={backHref} className={textLinkClass}>
        Voltar aos produtos
      </Link>
    </div>
  )
}
