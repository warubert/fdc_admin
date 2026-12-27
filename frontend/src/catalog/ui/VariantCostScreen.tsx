'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { AccessDenied } from '../../identity/ui/Notices'
import { selectCanReadMaterials } from '../../materials/state/materialSelectors'
import { materialHref } from '../../materials/ui/materialsRoute'
import { buttonClass, eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadVariantCosts } from '../application/variantCostThunks'
import type { CatalogError } from '../domain/category'
import { formatBrl } from '../domain/money'
import { formatVariantOptions, variantStatusLabel } from '../domain/variant'
import { formatMargin, formatPercent, type VariantCosts } from '../domain/variantCosts'
import { selectCanReadProducts, selectCanWriteProducts } from '../state/productSelectors'
import {
  CATALOG_MESSAGE_CLASS,
  CATALOG_STATUS_CLASS,
  MESSAGE_LINK_CLASS,
  NOTICE_CLASS,
  SECTION_TITLE_CLASS,
  STATUS_BADGE_CLASS,
  SUMMARY_LABEL_CLASS,
  SUMMARY_LIST_CLASS,
  SUMMARY_VALUE_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from './catalogStyles'
import {
  COSTS_LOADING,
  COSTS_SAVED,
  costLoadMessage,
  MATERIALS_WITHOUT_COST,
  NO_MATERIALS,
} from './costMessages'
import { PRICE_MISSING } from './priceMessages'
import { productErrorMessage } from './productMessages'
import { productHref } from './productsRoute'
import { useLeaveAfterTenantSwitch, useVariantPage } from './useVariantPage'
import { VariantCostFormDialog } from './VariantCostFormDialog'
import {
  formatCalculated,
  formatLineQuantity,
  formatLineUnitCost,
  lineName,
} from './variantCostFormat'
import { VARIANT_UNAVAILABLE_TITLE } from '../../inventory/ui/stockMessages'

/** Ficha de custos da variante (`/produtos/{id}/variantes/{vid}/custo`). */
export function VariantCostScreen() {
  const canRead = useAppSelector(selectCanReadProducts)
  const leftRef = useLeaveAfterTenantSwitch()
  if (!canRead) return <AccessDenied />
  return <VariantCostContent leftRef={leftRef} />
}

type CostsState =
  | { status: 'loading' }
  | { status: 'ready'; costs: VariantCosts }
  | { status: 'failed'; error: CatalogError }

function VariantCostContent({ leftRef }: { leftRef: RefObject<boolean> }) {
  const page = useVariantPage(leftRef)
  const { productId, variantId, blocked, product, variant, backHref } = page
  const dispatch = useAppDispatch()
  const canWrite = useAppSelector(selectCanWriteProducts)
  const canReadMaterials = useAppSelector(selectCanReadMaterials)
  const [costs, setCosts] = useState<CostsState>({ status: 'loading' })
  const [reloads, setReloads] = useState(0)
  const [editing, setEditing] = useState(false)
  const [status, setStatus] = useState('')
  const editRef = useRef<HTMLButtonElement>(null)

  const reloadCosts = useCallback(() => setReloads((count) => count + 1), [])

  // A ficha só é consultada depois de a variante ser localizada; um resultado descartado (troca
  // de loja ou fim da sessão) não é exibido.
  const found = variant !== null
  useEffect(() => {
    if (!found || blocked || leftRef.current) return
    let active = true
    setCosts({ status: 'loading' })
    void dispatch(loadVariantCosts({ variantId })).then((result) => {
      if (!active) return
      if (loadVariantCosts.fulfilled.match(result)) {
        setCosts({ status: 'ready', costs: result.payload })
      } else if (!result.meta.discarded) {
        setCosts({ status: 'failed', error: result.payload ?? { kind: 'unexpected' } })
      }
    })
    return () => {
      active = false
    }
  }, [found, blocked, dispatch, variantId, reloads, leftRef])

  const handleSaved = () => {
    setEditing(false)
    setStatus(COSTS_SAVED)
    reloadCosts()
  }
  const handleUnavailable = () => {
    setEditing(false)
    page.relocate()
    reloadCosts()
  }

  const { gone, failure } = page
  let body: ReactNode = null
  if (gone) {
    body = (
      <div className="flex flex-col gap-4">
        <h1 tabIndex={-1} className={pageTitleClass}>
          {VARIANT_UNAVAILABLE_TITLE}
        </h1>
        <Link href={backHref} className={textLinkClass}>
          Voltar aos produtos
        </Link>
      </div>
    )
  } else if (failure) {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">{productErrorMessage('query', failure).text}</p>
        <button type="button" className={buttonClass()} onClick={page.reload}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (variant && product) {
    body = (
      <>
        <header className="flex flex-col gap-4 border-b border-line pb-6">
          <Link href={productHref(productId)} className={textLinkClass}>
            <ArrowLeft size={16} aria-hidden="true" />
            Voltar ao produto
          </Link>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-2">
              <p className={eyebrowClass}>CUSTOS</p>
              <h1 tabIndex={-1} className={`${pageTitleClass} wrap-anywhere`}>
                {variant.sku}
              </h1>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
                <span className="wrap-anywhere">
                  {product.name} · {variant.name}
                </span>
                {variant.options.length > 0 && <span>{formatVariantOptions(variant.options)}</span>}
                <span className={STATUS_BADGE_CLASS}>{variantStatusLabel(variant.status)}</span>
              </p>
            </div>
            {canWrite && costs.status === 'ready' && (
              <button
                ref={editRef}
                type="button"
                className={buttonClass({ variant: 'primary' })}
                onClick={() => {
                  setStatus('')
                  setEditing(true)
                }}
              >
                Editar ficha
              </button>
            )}
          </div>
        </header>
        <CostsBody costs={costs} canReadMaterials={canReadMaterials} onRetry={reloadCosts} />
        {editing && costs.status === 'ready' && (
          <VariantCostFormDialog
            variantId={variantId}
            costs={costs.costs}
            onClose={() => setEditing(false)}
            onSaved={handleSaved}
            onUncertain={reloadCosts}
            onUnavailable={handleUnavailable}
            returnFocusFallback={() => editRef.current}
          />
        )}
      </>
    )
  }

  const waiting = !gone && !failure && !(variant && product)
  return (
    <section>
      {body}
      <p
        className={status ? CATALOG_STATUS_CLASS : CATALOG_MESSAGE_CLASS}
        role="status"
        aria-live="polite"
      >
        {status || (waiting ? 'Carregando…' : '')}
      </p>
    </section>
  )
}

function CostsBody({
  costs,
  canReadMaterials,
  onRetry,
}: {
  costs: CostsState
  canReadMaterials: boolean
  onRetry: () => void
}) {
  if (costs.status === 'loading') {
    return (
      <p className={CATALOG_MESSAGE_CLASS} aria-busy="true">
        {COSTS_LOADING}
      </p>
    )
  }
  if (costs.status === 'failed') {
    return (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">{costLoadMessage(costs.error)}</p>
        <button type="button" className={buttonClass()} onClick={onRetry}>
          Tentar novamente
        </button>
      </div>
    )
  }
  const value = costs.costs
  return (
    <>
      {value.materialsWithoutCost.length > 0 && (
        <MissingCostNotice costs={value} canReadMaterials={canReadMaterials} />
      )}
      <CostSummary costs={value} />
      <CostLines costs={value} />
    </>
  )
}

function MissingCostNotice({
  costs,
  canReadMaterials,
}: {
  costs: VariantCosts
  canReadMaterials: boolean
}) {
  const missing = costs.materialsWithoutCost.map((id) => ({
    id,
    name: lineName(costs.lines.find((line) => line.materialId === id) ?? { materialName: null }),
  }))
  return (
    <div className={`mt-6 ${NOTICE_CLASS}`} role="alert">
      <p>{MATERIALS_WITHOUT_COST}</p>
      <ul className="mt-2 list-disc pl-5">
        {missing.map((item) => (
          <li key={item.id}>
            {canReadMaterials ? (
              <Link href={materialHref(item.id)} className={MESSAGE_LINK_CLASS}>
                {item.name}
              </Link>
            ) : (
              item.name
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function CostSummary({ costs }: { costs: VariantCosts }) {
  const rows: [string, string][] = [
    ['Custo dos materiais', formatCalculated(costs.materialsCost)],
    [`Perda (${formatPercent(costs.lossPercent)})`, formatCalculated(costs.lossCost)],
    ['Mão de obra', formatBrl(costs.laborCost)],
    ['Máquina', formatBrl(costs.machineCost)],
    ['Custo total', formatCalculated(costs.totalCost)],
    [
      'Preço de venda',
      costs.effectivePrice === null ? PRICE_MISSING : formatBrl(costs.effectivePrice),
    ],
    ['Margem', formatCalculated(costs.margin, formatMargin)],
    ['Margem %', formatCalculated(costs.marginPercent, formatPercent)],
  ]
  return (
    <section className="mt-6" aria-labelledby="resumo-custos">
      <h2 id="resumo-custos" className={SECTION_TITLE_CLASS}>
        Resumo dos custos
      </h2>
      <dl className={`mt-4 ${SUMMARY_LIST_CLASS}`}>
        {rows.map(([label, text]) => (
          <div key={label} className="contents">
            <dt className={SUMMARY_LABEL_CLASS}>{label}</dt>
            <dd className={SUMMARY_VALUE_CLASS}>{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function CostLines({ costs }: { costs: VariantCosts }) {
  return (
    <section className="mt-8" aria-labelledby="materiais-ficha">
      <h2 id="materiais-ficha" className={SECTION_TITLE_CLASS}>
        Materiais da ficha
      </h2>
      {costs.lines.length === 0 ? (
        <p className={CATALOG_MESSAGE_CLASS}>{NO_MATERIALS}</p>
      ) : (
        <table className={`mt-4 ${TABLE_CLASS}`} aria-labelledby="materiais-ficha">
          <thead className={TABLE_HEAD_CLASS}>
            <tr>
              {['Material', 'Quantidade', 'Custo unitário', 'Custo'].map((label) => (
                <th key={label} scope="col" className={TABLE_HEADER_CLASS}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {costs.lines.map((line) => (
              <tr key={line.materialId} className={TABLE_ROW_CLASS}>
                <td data-label="Material" className={TABLE_CELL_CLASS}>
                  {lineName(line)}
                </td>
                <td data-label="Quantidade" className={`${TABLE_CELL_CLASS} tabular-nums`}>
                  {formatLineQuantity(line)}
                </td>
                <td data-label="Custo unitário" className={`${TABLE_CELL_CLASS} tabular-nums`}>
                  {formatLineUnitCost(line)}
                </td>
                <td data-label="Custo" className={`${TABLE_CELL_CLASS} tabular-nums`}>
                  {line.cost === null ? '—' : formatBrl(line.cost)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
