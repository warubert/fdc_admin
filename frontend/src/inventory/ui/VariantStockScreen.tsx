'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { formatVariantOptions, variantStatusLabel } from '../../catalog/domain/variant'
import { selectCanReadProducts } from '../../catalog/state/productSelectors'
import {
  CATALOG_MESSAGE_CLASS,
  CATALOG_STATUS_CLASS,
  STATUS_BADGE_CLASS,
} from '../../catalog/ui/catalogStyles'
import { productErrorMessage } from '../../catalog/ui/productMessages'
import { productHref } from '../../catalog/ui/productsRoute'
import { useLeaveAfterTenantSwitch, useVariantPage } from '../../catalog/ui/useVariantPage'
import { AccessDenied } from '../../identity/ui/Notices'
import { buttonClass, eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadStockMovements, loadVariantStock } from '../application/stockThunks'
import type { StockSetResult } from '../domain/stock'
import { formatQuantity } from '../domain/stockFormat'
import {
  selectCanAdjustStock,
  selectCanReadStock,
  selectStockEntry,
  selectStockMovements,
} from '../state/stockSelectors'
import { selectCanReadOrders } from '../../orders/state/ordersSelectors'
import { StockMovementsTable } from './StockMovementsTable'
import { StockQuantityDialog } from './StockQuantityDialog'
import {
  STOCK_FAILED,
  STOCK_LOADING,
  stockSetSuccess,
  VARIANT_UNAVAILABLE_TITLE,
} from './stockMessages'
import { STOCK_FAILED_CLASS, STOCK_RETRY_BUTTON_CLASS } from './stockStyles'

/** Página de estoque da variante (`/produtos/{id}/variantes/{vid}/estoque`). */
export function VariantStockScreen() {
  const canReadProducts = useAppSelector(selectCanReadProducts)
  const canReadStock = useAppSelector(selectCanReadStock)
  const leftRef = useLeaveAfterTenantSwitch()
  if (!canReadProducts || !canReadStock) return <AccessDenied />
  return <VariantStockContent leftRef={leftRef} />
}

function VariantStockContent({ leftRef }: { leftRef: RefObject<boolean> }) {
  const page = useVariantPage(leftRef)
  const { productId, variantId, blocked, product, variant, backHref } = page
  const dispatch = useAppDispatch()
  const movements = useAppSelector(selectStockMovements)
  const entry = useAppSelector((state) => selectStockEntry(state, variantId))
  const canAdjust = useAppSelector(selectCanAdjustStock)
  const canReadOrders = useAppSelector(selectCanReadOrders)
  const [historyPage, setPage] = useState(1)
  const [balanceReloads, setBalanceReloads] = useState(0)
  const [historyReloads, setHistoryReloads] = useState(0)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [status, setStatus] = useState('')
  const editRef = useRef<HTMLButtonElement>(null)
  const unavailableTitleRef = useRef<HTMLHeadingElement>(null)

  // Saldo e histórico só depois de a variante ser localizada.
  const found = variant !== null
  useEffect(() => {
    if (!found || blocked || leftRef.current) return
    void dispatch(loadVariantStock({ variantId }))
  }, [found, blocked, dispatch, variantId, balanceReloads, leftRef])
  useEffect(() => {
    if (!found || blocked || leftRef.current) return
    void dispatch(loadStockMovements({ variantId, page: historyPage }))
  }, [found, blocked, dispatch, variantId, historyPage, historyReloads, leftRef])

  // O saldo exibido no diálogo é o último confirmado: uma recarga em curso não o fecha.
  const [knownBalance, setKnownBalance] = useState<number | null>(null)
  if (entry?.status === 'ready' && entry.quantity !== knownBalance) setKnownBalance(entry.quantity)
  const balanceReady = entry?.status === 'ready'
  // O backend aceita definir o estoque de qualquer variante; a permissão decide (ADR-027).
  const canEdit = canAdjust && balanceReady

  // Sucesso: o saldo já veio do servidor; só o histórico é recarregado, a partir da página 1.
  const handleSaved = (result: StockSetResult) => {
    setDialogOpen(false)
    setStatus(
      stockSetSuccess({
        previousQuantity: result.previousQuantity,
        quantity: result.quantity,
        changed: result.movement !== null,
      }),
    )
    setPage(1)
    setHistoryReloads((count) => count + 1)
  }
  // Resultado incerto: confere saldo e histórico sem fechar o diálogo.
  const handleUncertain = () => {
    setPage(1)
    setBalanceReloads((count) => count + 1)
    setHistoryReloads((count) => count + 1)
  }
  const handleUnavailable = (message: string) => {
    setDialogOpen(false)
    setStatus(message)
    page.relocate()
  }

  const { gone, failure } = page
  let body: ReactNode = null
  if (gone) {
    body = <VariantUnavailable backHref={backHref} titleRef={unavailableTitleRef} />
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
          <div className="flex min-w-0 flex-col gap-2">
            <p className={eyebrowClass}>ESTOQUE</p>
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
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="text-sm text-ink-soft">Saldo atual</p>
          <BalanceValue
            loading={entry === undefined || entry.status === 'loading'}
            quantity={entry?.status === 'ready' ? entry.quantity : null}
            onRetry={() => void dispatch(loadVariantStock({ variantId }))}
          />
          {canEdit && (
            <button
              ref={editRef}
              type="button"
              className={buttonClass({ variant: 'primary' })}
              onClick={() => {
                setStatus('')
                setDialogOpen(true)
              }}
            >
              Definir quantidade
            </button>
          )}
        </div>
        <StockMovementsTable
          canReadOrders={canReadOrders}
          movements={movements}
          onNavigate={setPage}
          onRetry={() => setHistoryReloads((count) => count + 1)}
        />
        {dialogOpen && knownBalance !== null && (
          <StockQuantityDialog
            variant={variant}
            balance={knownBalance}
            onClose={() => setDialogOpen(false)}
            onSaved={handleSaved}
            onUncertain={handleUncertain}
            onUnavailable={handleUnavailable}
            returnFocusFallback={() => editRef.current}
          />
        )}
      </>
    )
  }

  // Região de status única da página: carregamento e avisos.
  const waiting = !gone && !failure && !(variant && product)
  const statusRegion = (
    <p
      className={status ? CATALOG_STATUS_CLASS : CATALOG_MESSAGE_CLASS}
      role="status"
      aria-live="polite"
    >
      {status || (waiting ? 'Carregando…' : '')}
    </p>
  )

  return (
    <section>
      {body}
      {statusRegion}
    </section>
  )
}

function BalanceValue({
  loading,
  quantity,
  onRetry,
}: {
  loading: boolean
  quantity: number | null
  onRetry: () => void
}) {
  if (loading) return <p aria-busy="true">{STOCK_LOADING}</p>
  if (quantity !== null)
    return <p className="font-display text-2xl font-bold">{formatQuantity(quantity)}</p>
  return (
    <p className={STOCK_FAILED_CLASS}>
      {STOCK_FAILED}
      <button type="button" className={STOCK_RETRY_BUTTON_CLASS} onClick={onRetry}>
        Tentar de novo
      </button>
    </p>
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
        {VARIANT_UNAVAILABLE_TITLE}
      </h1>
      <Link href={backHref} className={textLinkClass}>
        Voltar aos produtos
      </Link>
    </div>
  )
}
