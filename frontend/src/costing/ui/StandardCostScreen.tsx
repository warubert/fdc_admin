'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { formatVariantOptions } from '../../catalog/domain/variant'
import { isProductId } from '../../catalog/domain/product'
import { selectProductsBackHref } from '../../catalog/state/productSelectors'
import { STATUS_BADGE_CLASS } from '../../catalog/ui/catalogStyles'
import { productErrorMessage } from '../../catalog/ui/productMessages'
import { useLeaveAfterTenantSwitch } from '../../engineering/ui/useLeaveAfterTenantSwitch'
import { useVariantContext } from '../../engineering/ui/useVariantContext'
import { AccessDenied } from '../../identity/ui/Notices'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import { formatDateText } from '../../shared/domain/dateText'
import { formatMoney } from '../../shared/domain/decimalDisplay'
import { buttonClass, eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadStandardCost } from '../application/variantCostThunks'
import { selectCanSeeVariantCost, selectStandardCostEntry } from '../state/costingSelectors'
import { CostComposition } from './CostComposition'
import { costingErrorMessage, STANDARD_UNAVAILABLE } from './costingMessages'
import { variantCostHref } from './costingRoute'
import {
  COSTING_MESSAGE_CLASS,
  COSTING_PANEL_CLASS,
  COSTING_SECTION_TITLE_CLASS,
} from './costingStyles'
import { useCostReferences } from './useCostReferences'

/** Snapshot do custo padrão (`.../custo/padroes/{padraoId}`; contracts/ui-costs.md). */
export function StandardCostScreen() {
  const canSee = useAppSelector(selectCanSeeVariantCost)
  const leftRef = useLeaveAfterTenantSwitch()
  if (!canSee) return <AccessDenied />
  return <StandardCostContent leftRef={leftRef} />
}

function StandardCostContent({ leftRef }: { leftRef: RefObject<boolean> }) {
  const context = useVariantContext(leftRef)
  const { productId, variantId, blocked, product, variant } = context
  const params = useParams<{ padraoId?: string | string[] }>()
  const standardId = typeof params.padraoId === 'string' ? params.padraoId : ''
  const validStandard = isProductId(standardId)
  const dispatch = useAppDispatch()
  const backHref = useAppSelector(selectProductsBackHref)
  const entry = useAppSelector((state) => selectStandardCostEntry(state, standardId))
  const [reloads, setReloads] = useState(0)
  const titleRef = useRef<HTMLHeadingElement>(null)

  const found = variant !== null
  const ready = found && validStandard && !blocked
  useEffect(() => {
    if (!ready || leftRef.current) return
    void dispatch(loadStandardCost({ id: standardId }))
  }, [ready, dispatch, standardId, reloads, leftRef])
  const references = useCostReferences(ready, leftRef)

  // Padrão de outra variante nunca é exibido: tratado como indisponível (research R9).
  const standard = entry.value ?? null
  const mismatch = standard !== null && standard.variantId !== variantId
  const gone =
    context.gone ||
    !validStandard ||
    mismatch ||
    (entry.status === 'failed' && entry.error?.kind === 'not_found')

  let body = null
  if (gone) {
    body = (
      <div className="flex flex-col gap-4">
        <h1 ref={titleRef} tabIndex={-1} className={pageTitleClass}>
          {STANDARD_UNAVAILABLE}
        </h1>
        <Link href={backHref} className={textLinkClass}>
          Voltar aos produtos
        </Link>
      </div>
    )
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
    body = (
      <>
        <header className="flex flex-col gap-4 border-b border-line pb-6">
          <Link href={variantCostHref(productId, variantId)} className={textLinkClass}>
            <ArrowLeft size={16} aria-hidden="true" />
            Voltar ao custo
          </Link>
          <div className="flex min-w-0 flex-col gap-2">
            <p className={eyebrowClass}>CUSTO PADRÃO</p>
            <h1 tabIndex={-1} className={`${pageTitleClass} wrap-anywhere`}>
              {`Custo padrão de ${variant.sku}`}
            </h1>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
              <span className="wrap-anywhere">{product.name}</span>
              {variant.options.length > 0 && <span>{formatVariantOptions(variant.options)}</span>}
            </p>
          </div>
        </header>
        {standard && !mismatch ? (
          <>
            <div className={COSTING_PANEL_CLASS}>
              <p className="m-0 flex flex-wrap items-center gap-3">
                <span className="text-base font-bold">{`Custo padrão: ${formatMoney(standard.totalCost)}`}</span>
                <span className={STATUS_BADGE_CLASS}>
                  {standard.isCurrent ? 'Vigente' : 'Substituído'}
                </span>
              </p>
              <p className="m-0">{`Fixado em ${formatOccurredAt(standard.createdAt)}`}</p>
              <p className="m-0">
                {standard.specificationVersionIsCurrent
                  ? `Ficha versão ${standard.specificationVersionNumber}`
                  : `Ficha versão ${standard.specificationVersionNumber} (não é mais a vigente)`}
              </p>
              <p className="m-0">{`Taxas de ${formatDateText(standard.referenceDate)}`}</p>
            </div>
            <section className="mt-8" aria-labelledby="padrao-composicao">
              <h2 id="padrao-composicao" className={COSTING_SECTION_TITLE_CLASS}>
                Composição do custo
              </h2>
              <CostComposition
                items={standard.items}
                operations={standard.operations}
                overhead={standard.overhead}
                totals={standard.totals}
                references={references}
              />
            </section>
          </>
        ) : entry.status === 'failed' && entry.error ? (
          <div className={COSTING_MESSAGE_CLASS}>
            <p role="alert">{costingErrorMessage('query', entry.error).text}</p>
            <button
              type="button"
              className={buttonClass()}
              onClick={() => setReloads((count) => count + 1)}
            >
              Tentar de novo
            </button>
          </div>
        ) : (
          <p className={COSTING_MESSAGE_CLASS}>Carregando custo padrão…</p>
        )}
      </>
    )
  }

  const waiting = !gone && !context.failure && !(variant && product)
  return (
    <section>
      {body}
      <p className={COSTING_MESSAGE_CLASS} role="status" aria-live="polite">
        {waiting ? 'Carregando…' : ''}
      </p>
    </section>
  )
}
