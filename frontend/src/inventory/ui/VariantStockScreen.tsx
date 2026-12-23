'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { loadProduct } from '../../catalog/application/productThunks'
import { locateVariant } from '../../catalog/application/variantThunks'
import { isProductId } from '../../catalog/domain/product'
import {
  formatVariantOptions,
  variantStatusLabel,
  type Variant,
} from '../../catalog/domain/variant'
import { productListApplied } from '../../catalog/state/productsSlice'
import {
  selectCanReadProducts,
  selectCurrentProduct,
  selectProductListRequired,
  selectProductsBackHref,
} from '../../catalog/state/productSelectors'
import { selectLocatedVariant } from '../../catalog/state/variantSelectors'
import {
  CATALOG_MESSAGE_CLASS,
  CATALOG_STATUS_CLASS,
  STATUS_BADGE_CLASS,
} from '../../catalog/ui/catalogStyles'
import { productErrorMessage } from '../../catalog/ui/productMessages'
import { PRODUCTS_PATH, productHref } from '../../catalog/ui/productsRoute'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { buttonClass, eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { ItemValuationSection } from '../../valuation/ui/ItemValuationSection'
import { loadStockMovements, loadVariantStock } from '../application/stockThunks'
import { formatQuantity } from '../domain/stockFormat'
import {
  selectCanAdjustStock,
  selectCanReadStock,
  selectStockEntry,
  selectStockMovements,
} from '../state/stockSelectors'
import { MovementFormDialog } from './MovementFormDialog'
import { StockMovementsTable } from './StockMovementsTable'
import {
  STOCK_FAILED,
  STOCK_LOADING,
  STOCK_SUCCESS,
  VARIANT_UNAVAILABLE_TITLE,
} from './stockMessages'
import { STOCK_FAILED_CLASS, STOCK_RETRY_BUTTON_CLASS } from './stockStyles'

/** Página de estoque da variante (`/produtos/{id}/variantes/{vid}/estoque`; contracts/ui-stock.md). */
export function VariantStockScreen() {
  const canReadProducts = useAppSelector(selectCanReadProducts)
  const canReadStock = useAppSelector(selectCanReadStock)
  // Fica fora da verificação de permissão: a nova loja pode não dar leitura de estoque, e a
  // página ainda precisa voltar à lista de produtos.
  const leftRef = useLeaveAfterTenantSwitch()
  if (!canReadProducts || !canReadStock) return <AccessDenied />
  return <VariantStockContent leftRef={leftRef} />
}

/**
 * Saída para a lista após a troca de loja: os ids abertos são da loja anterior e não são mais
 * consultados, mesmo antes de a navegação desmontar a página (research R3).
 */
function useLeaveAfterTenantSwitch(): RefObject<boolean> {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const listRequired = useAppSelector(selectProductListRequired)
  const leftRef = useRef(false)
  useEffect(() => {
    if (switching || !listRequired) return
    leftRef.current = true
    router.replace(PRODUCTS_PATH)
    dispatch(productListApplied())
  }, [switching, listRequired, router, dispatch])
  return leftRef
}

function VariantStockContent({ leftRef }: { leftRef: RefObject<boolean> }) {
  const params = useParams<{ produtoId?: string | string[]; varianteId?: string | string[] }>()
  const productId = typeof params.produtoId === 'string' ? params.produtoId : ''
  const variantId = typeof params.varianteId === 'string' ? params.varianteId : ''
  const validIds = isProductId(productId) && isProductId(variantId)
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const listRequired = useAppSelector(selectProductListRequired)
  const backHref = useAppSelector(selectProductsBackHref)
  const current = useAppSelector(selectCurrentProduct)
  const located = useAppSelector(selectLocatedVariant)
  const movements = useAppSelector(selectStockMovements)
  const entry = useAppSelector((state) => selectStockEntry(state, variantId))
  const canAdjust = useAppSelector(selectCanAdjustStock)
  const [page, setPage] = useState(1)
  const [reloads, setReloads] = useState(0)
  const [balanceReloads, setBalanceReloads] = useState(0)
  const [historyReloads, setHistoryReloads] = useState(0)
  const [relocations, setRelocations] = useState(0)
  const [valuationReloads, setValuationReloads] = useState(0)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [status, setStatus] = useState('')
  const registerRef = useRef<HTMLButtonElement>(null)
  const unavailableTitleRef = useRef<HTMLHeadingElement>(null)

  const blocked = !validIds || switching || listRequired

  const reloadProduct = useCallback(() => setReloads((count) => count + 1), [])

  useEffect(() => {
    if (!blocked && !leftRef.current) void dispatch(loadProduct({ productId }))
  }, [blocked, dispatch, productId, reloads, leftRef])

  const mine = current.productId === productId
  const product = mine && current.status === 'ready' ? current.product : null
  const productGone =
    validIds && mine && current.status === 'failed' && current.error?.kind === 'not_found'
  const productFailed = validIds && mine && current.status === 'failed' && !productGone

  // A variante só é localizada depois de o produto carregar (research R4).
  const productLoaded = product !== null
  useEffect(() => {
    if (blocked || leftRef.current || !productLoaded) return
    void dispatch(locateVariant({ productId, variantId }))
  }, [blocked, dispatch, productId, variantId, productLoaded, reloads, relocations, leftRef])

  const variant: Variant | null =
    located.status === 'found' &&
    located.productId === productId &&
    located.variant.id === variantId
      ? located.variant
      : null
  const locateFailed =
    located.status === 'failed' &&
    located.productId === productId &&
    located.variantId === variantId
      ? located.error
      : null
  const variantGone = locateFailed?.kind === 'not_found'

  // Saldo e histórico só depois de a variante ser localizada.
  const found = variant !== null
  useEffect(() => {
    if (!found || blocked || leftRef.current) return
    void dispatch(loadVariantStock({ variantId }))
  }, [found, blocked, dispatch, variantId, balanceReloads, leftRef])
  useEffect(() => {
    if (!found || blocked || leftRef.current) return
    void dispatch(loadStockMovements({ variantId, page }))
  }, [found, blocked, dispatch, variantId, page, historyReloads, leftRef])

  // O saldo exibido no diálogo é o último confirmado: uma recarga em curso não o fecha.
  const [knownBalance, setKnownBalance] = useState<number | null>(null)
  if (entry?.status === 'ready' && entry.quantity !== knownBalance) setKnownBalance(entry.quantity)
  const balanceReady = entry?.status === 'ready'
  const canRegister = canAdjust && variant?.status === 'active' && balanceReady

  // Sucesso: o saldo já veio do servidor; só o histórico é recarregado, a partir da página 1.
  const handleRecorded = () => {
    setDialogOpen(false)
    setStatus(STOCK_SUCCESS)
    setPage(1)
    setHistoryReloads((count) => count + 1)
    // O movimento muda valor e custo médio: a seção de valorização consulta de novo.
    setValuationReloads((count) => count + 1)
  }
  // Resultado incerto: confere saldo e histórico sem fechar o diálogo.
  const handleUncertain = () => {
    setPage(1)
    setBalanceReloads((count) => count + 1)
    setHistoryReloads((count) => count + 1)
    setValuationReloads((count) => count + 1)
  }
  const handleUnavailable = (message: string) => {
    setDialogOpen(false)
    setStatus(message)
    setRelocations((count) => count + 1)
  }

  const gone = !validIds || productGone || variantGone
  let body: ReactNode = null
  if (gone) {
    body = <VariantUnavailable backHref={backHref} titleRef={unavailableTitleRef} />
  } else if (productFailed && current.error) {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">{productErrorMessage('query', current.error).text}</p>
        <button type="button" className={buttonClass()} onClick={reloadProduct}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (locateFailed) {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">{productErrorMessage('query', locateFailed).text}</p>
        <button type="button" className={buttonClass()} onClick={reloadProduct}>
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
          {canRegister && (
            <button
              ref={registerRef}
              type="button"
              className={buttonClass({ variant: 'primary' })}
              onClick={() => {
                setStatus('')
                setDialogOpen(true)
              }}
            >
              Registrar movimento
            </button>
          )}
        </div>
        <StockMovementsTable
          movements={movements}
          onNavigate={setPage}
          onRetry={() => setHistoryReloads((count) => count + 1)}
        />
        <ItemValuationSection
          itemKind="variant"
          itemId={variantId}
          reloadToken={valuationReloads}
        />
        {dialogOpen && knownBalance !== null && (
          <MovementFormDialog
            variant={variant}
            balance={knownBalance}
            onClose={() => setDialogOpen(false)}
            onRecorded={handleRecorded}
            onUncertain={handleUncertain}
            onUnavailable={handleUnavailable}
            returnFocusFallback={() => registerRef.current}
          />
        )}
      </>
    )
  }

  // Região de status única da página: carregamento e avisos.
  const waiting = !gone && !productFailed && !locateFailed && !(variant && product)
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
