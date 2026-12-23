'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react'
import { formatVariantOptions, variantStatusLabel } from '../../catalog/domain/variant'
import { selectProductsBackHref } from '../../catalog/state/productSelectors'
import { parsePageParam } from '../../catalog/domain/listPagination'
import { STATUS_BADGE_CLASS } from '../../catalog/ui/catalogStyles'
import { productErrorMessage } from '../../catalog/ui/productMessages'
import { productHref } from '../../catalog/ui/productsRoute'
import { selectCanReadSpecifications } from '../../engineering/state/specificationSelectors'
import { specificationHref } from '../../engineering/ui/specificationRoute'
import { useLeaveAfterTenantSwitch } from '../../engineering/ui/useLeaveAfterTenantSwitch'
import { useVariantContext } from '../../engineering/ui/useVariantContext'
import { AccessDenied } from '../../identity/ui/Notices'
import { formatDateText } from '../../shared/domain/dateText'
import { formatMoney } from '../../shared/domain/decimalDisplay'
import { buttonClass, eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadStandardCostHistory, loadVariantCost } from '../application/variantCostThunks'
import { fixAvailability } from '../domain/fixAvailability'
import type { CostEstimate, VariantCost } from '../domain/variantCost'
import {
  selectCanManageCosting,
  selectCanSeeVariantCost,
  selectStandardHistoryEntry,
  selectVariantCostEntry,
} from '../state/costingSelectors'
import { CostComposition } from './CostComposition'
import { CurrentStandardCost } from './CurrentStandardCost'
import {
  costingErrorMessage,
  FIX_BLOCKED_TEXT,
  FIX_SUCCESS,
  UNAVAILABLE,
  VARIANT_UNAVAILABLE,
} from './costingMessages'
import { variantCostHref } from './costingRoute'
import { FixStandardCostDialog } from './FixStandardCostDialog'
import { StandardCostHistory } from './StandardCostHistory'
import { useCostReferences } from './useCostReferences'
import {
  COSTING_MESSAGE_CLASS,
  COSTING_NOTE_CLASS,
  COSTING_PANEL_CLASS,
  COSTING_SECTION_TITLE_CLASS,
  COSTING_LINK_CLASS,
  COSTING_STATUS_CLASS,
} from './costingStyles'
import { MarginSummary } from './MarginSummary'
import { PendencyList } from './PendencyList'

/** Custo da variante (`/produtos/{id}/variantes/{vid}/custo`; contracts/ui-costs.md). */
export function VariantCostScreen() {
  const canSee = useAppSelector(selectCanSeeVariantCost)
  // Fica fora da verificação de permissão: a nova loja pode não dar leitura de custo, e a página
  // ainda precisa voltar à lista de produtos.
  const leftRef = useLeaveAfterTenantSwitch()
  if (!canSee) return <AccessDenied />
  return <VariantCostContent leftRef={leftRef} />
}

function VariantCostContent({ leftRef }: { leftRef: RefObject<boolean> }) {
  const context = useVariantContext(leftRef)
  const { productId, variantId, blocked, product, variant } = context
  const dispatch = useAppDispatch()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { page, normalized } = parsePageParam(searchParams.get('pagina'))
  const backHref = useAppSelector(selectProductsBackHref)
  const entry = useAppSelector((state) => selectVariantCostEntry(state, variantId))
  const history = useAppSelector((state) => selectStandardHistoryEntry(state, variantId))
  const canManage = useAppSelector(selectCanManageCosting)
  const canReadSpecifications = useAppSelector(selectCanReadSpecifications)
  const [costReloads, setCostReloads] = useState(0)
  const [historyReloads, setHistoryReloads] = useState(0)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [status, setStatus] = useState('')
  const fixRef = useRef<HTMLButtonElement>(null)
  const unavailableTitleRef = useRef<HTMLHeadingElement>(null)
  const estimateTitleId = useId()
  const compositionTitleId = useId()
  const standardTitleId = useId()
  const historyTitleId = useId()
  const reasonId = useId()

  useEffect(() => {
    if (normalized && !blocked) router.replace(variantCostHref(productId, variantId))
  }, [normalized, blocked, router, productId, variantId])

  // O custo e o histórico só são consultados depois de a variante ser localizada no produto da
  // página.
  const found = variant !== null
  useEffect(() => {
    if (!found || blocked || leftRef.current) return
    void dispatch(loadVariantCost({ variantId }))
  }, [found, blocked, dispatch, variantId, costReloads, leftRef])
  useEffect(() => {
    if (!found || blocked || leftRef.current) return
    void dispatch(loadStandardCostHistory({ variantId, page }))
  }, [found, blocked, dispatch, variantId, page, historyReloads, leftRef])
  const references = useCostReferences(found && !blocked, leftRef)

  const cost = entry.value && entry.value.variantId === variantId ? entry.value : null
  const costGone = entry.status === 'failed' && entry.error?.kind === 'not_found'
  const reloadCost = () => setCostReloads((count) => count + 1)
  const reloadHistory = () => setHistoryReloads((count) => count + 1)
  const reloadAll = () => {
    reloadCost()
    reloadHistory()
  }

  const handleFixed = () => {
    setDialogOpen(false)
    setStatus(FIX_SUCCESS)
    // O novo padrão é o mais recente: o histórico volta à primeira página.
    if (page > 1) router.replace(variantCostHref(productId, variantId))
    reloadAll()
  }
  const handleReload = () => {
    setDialogOpen(false)
    reloadAll()
  }

  let body: ReactNode = null
  if (context.gone || costGone) {
    body = <VariantUnavailable backHref={backHref} titleRef={unavailableTitleRef} />
  } else if (context.failure) {
    body = (
      <div className={COSTING_MESSAGE_CLASS}>
        <p role="alert">{productErrorMessage('query', context.failure).text}</p>
        <button type="button" className={buttonClass()} onClick={context.reload}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (variant && product) {
    const availability = cost ? fixAvailability(cost) : null
    body = (
      <>
        <header className="flex flex-col gap-4 border-b border-line pb-6">
          <Link href={productHref(productId)} className={textLinkClass}>
            <ArrowLeft size={16} aria-hidden="true" />
            Voltar ao produto
          </Link>
          <div className="flex min-w-0 flex-col gap-2">
            <p className={eyebrowClass}>CUSTO</p>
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

        <section className="mt-6" aria-labelledby={estimateTitleId}>
          <h2 id={estimateTitleId} className={COSTING_SECTION_TITLE_CLASS}>
            Custo estimado
          </h2>
          <EstimateSection
            cost={cost}
            loading={entry.status === 'idle' || entry.status === 'loading'}
            failure={entry.status === 'failed' && !cost ? entry.error : undefined}
            references={references}
            productId={productId}
            variantId={variantId}
            canReadSpecifications={canReadSpecifications}
            onRetry={reloadCost}
          />
        </section>

        {cost && hasComposition(cost.estimate) && (
          <section className="mt-8" aria-labelledby={compositionTitleId}>
            <h2 id={compositionTitleId} className={COSTING_SECTION_TITLE_CLASS}>
              Composição do custo
            </h2>
            <CostComposition
              items={cost.estimate.items}
              operations={cost.estimate.operations}
              overhead={cost.estimate.overhead}
              totals={cost.estimate.totals}
              references={references}
            />
          </section>
        )}

        {cost && <MarginSummary cost={cost} />}

        {cost && (
          <section className="mt-8" aria-labelledby={standardTitleId}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id={standardTitleId} className={COSTING_SECTION_TITLE_CLASS}>
                Custo padrão vigente
              </h2>
              {canManage && (
                <button
                  ref={fixRef}
                  type="button"
                  className={buttonClass({ variant: 'primary' })}
                  disabled={availability !== 'ok'}
                  aria-describedby={availability !== 'ok' ? reasonId : undefined}
                  onClick={() => {
                    setStatus('')
                    setDialogOpen(true)
                  }}
                >
                  Fixar custo padrão
                </button>
              )}
            </div>
            <CurrentStandardCost standard={cost.currentStandardCost} />
            {canManage && availability && availability !== 'ok' && (
              <p id={reasonId} className={`mt-3 ${COSTING_NOTE_CLASS}`}>
                {FIX_BLOCKED_TEXT[availability]}
              </p>
            )}
          </section>
        )}

        <section className="mt-8" aria-labelledby={historyTitleId}>
          <h2 id={historyTitleId} className={COSTING_SECTION_TITLE_CLASS}>
            Histórico de custos padrão
          </h2>
          <StandardCostHistory
            productId={productId}
            variantId={variantId}
            page={page}
            entry={history}
            onNavigate={(next) => router.push(variantCostHref(productId, variantId, next))}
            onRetry={reloadHistory}
          />
        </section>

        {dialogOpen && cost?.estimate.totals?.total && (
          <FixStandardCostDialog
            variantId={variantId}
            sku={variant.sku}
            total={cost.estimate.totals.total}
            onClose={() => setDialogOpen(false)}
            onFixed={handleFixed}
            onReload={handleReload}
            returnFocusFallback={() => fixRef.current}
          />
        )}
      </>
    )
  }

  const waiting = !context.gone && !costGone && !context.failure && !(variant && product)
  return (
    <section>
      {body}
      <p
        className={status ? COSTING_STATUS_CLASS : COSTING_MESSAGE_CLASS}
        role="status"
        aria-live="polite"
      >
        {status || (waiting ? 'Carregando…' : '')}
      </p>
    </section>
  )
}

type Composed = CostEstimate & {
  items: NonNullable<CostEstimate['items']>
  operations: NonNullable<CostEstimate['operations']>
  overhead: NonNullable<CostEstimate['overhead']>
  totals: NonNullable<CostEstimate['totals']>
}

/** Há composição para mostrar: a ficha vigente existe e a API devolveu todos os blocos. */
function hasComposition(estimate: CostEstimate): estimate is Composed {
  return (
    estimate.status !== 'no_current_specification' &&
    estimate.items !== null &&
    estimate.operations !== null &&
    estimate.overhead !== null &&
    estimate.totals !== null
  )
}

function EstimateSection({
  cost,
  loading,
  failure,
  references,
  productId,
  variantId,
  canReadSpecifications,
  onRetry,
}: {
  cost: VariantCost | null
  loading: boolean
  failure: Parameters<typeof costingErrorMessage>[1] | undefined
  references: Parameters<typeof PendencyList>[0]['references']
  productId: string
  variantId: string
  canReadSpecifications: boolean
  onRetry: () => void
}) {
  if (!cost && failure) {
    return (
      <div className={COSTING_MESSAGE_CLASS}>
        <p role="alert">{costingErrorMessage('query', failure).text}</p>
        <button type="button" className={buttonClass()} onClick={onRetry}>
          Tentar de novo
        </button>
      </div>
    )
  }
  if (!cost) {
    return (
      <p className={COSTING_MESSAGE_CLASS} aria-busy={loading ? true : undefined}>
        Carregando custo…
      </p>
    )
  }
  const { estimate } = cost
  if (estimate.status === 'no_current_specification') {
    return (
      <div className={COSTING_PANEL_CLASS}>
        <p className="m-0">Esta variante não tem ficha técnica vigente; não há custo estimado.</p>
        {canReadSpecifications && (
          <Link href={specificationHref(productId, variantId)} className={COSTING_LINK_CLASS}>
            Ficha técnica
          </Link>
        )}
      </div>
    )
  }
  return (
    <div className={COSTING_PANEL_CLASS}>
      <p className={`m-0 ${COSTING_NOTE_CLASS}`}>
        {`Ficha versão ${estimate.specificationVersionNumber ?? ''} · taxas de ${formatDateText(estimate.referenceDate)}`}
      </p>
      {estimate.status === 'complete' ? (
        <p className="m-0 text-base font-bold">
          {`Custo estimado por unidade: ${estimate.totals?.total ? formatMoney(estimate.totals.total) : UNAVAILABLE}`}
        </p>
      ) : (
        <>
          <p className="m-0 text-base font-bold">Custo incompleto</p>
          <PendencyList pendencies={estimate.pendencies} references={references} />
        </>
      )}
    </div>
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
