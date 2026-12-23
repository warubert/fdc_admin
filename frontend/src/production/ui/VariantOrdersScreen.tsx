'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { parsePageParam } from '../../catalog/domain/listPagination'
import { selectProductsBackHref } from '../../catalog/state/productSelectors'
import { productErrorMessage } from '../../catalog/ui/productMessages'
import { productHref } from '../../catalog/ui/productsRoute'
import { useLeaveAfterTenantSwitch } from '../../engineering/ui/useLeaveAfterTenantSwitch'
import { useVariantContext } from '../../engineering/ui/useVariantContext'
import { VARIANT_UNAVAILABLE } from '../../engineering/ui/specificationMessages'
import { AccessDenied } from '../../identity/ui/Notices'
import { buttonClass, eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadOrders, NO_FILTERS } from '../application/orderThunks'
import {
  selectCanManageProduction,
  selectCanReadProduction,
  selectVariantOrders,
} from '../state/productionSelectors'
import { OrderDialog } from './OrderDialog'
import { OrdersList } from './OrdersList'
import { orderHref, variantOrdersHref } from './productionRoute'
import {
  PRODUCTION_ACTIONS_CLASS,
  PRODUCTION_MESSAGE_CLASS,
  PRODUCTION_NOTE_CLASS,
} from './productionStyles'

/** Ordens da variante (`/produtos/{p}/variantes/{v}/producao`; contracts/ui-production.md). */
export function VariantOrdersScreen() {
  const canRead = useAppSelector(selectCanReadProduction)
  // Fora da verificação de permissão: a nova loja pode não dar leitura e a página ainda precisa
  // voltar à lista de produtos.
  const leftRef = useLeaveAfterTenantSwitch()
  if (!canRead) return <AccessDenied />
  return <VariantOrdersContent leftRef={leftRef} />
}

function VariantOrdersContent({ leftRef }: { leftRef: RefObject<boolean> }) {
  const context = useVariantContext(leftRef)
  const { productId, variantId, blocked, product, variant } = context
  const dispatch = useAppDispatch()
  const router = useRouter()
  const search = useSearchParams()
  const { page, normalized } = parsePageParam(search.get('pagina'))
  const backHref = useAppSelector(selectProductsBackHref)
  const entry = useAppSelector((state) => selectVariantOrders(state, variantId))
  const canManage = useAppSelector(selectCanManageProduction)
  const [reloads, setReloads] = useState(0)
  const [creating, setCreating] = useState(false)
  const newRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (normalized && !blocked) router.replace(variantOrdersHref(productId, variantId))
  }, [normalized, blocked, router, productId, variantId])

  const found = variant !== null
  useEffect(() => {
    if (!found || blocked || leftRef.current) return
    void dispatch(loadOrders({ variantId, page, filters: NO_FILTERS }))
  }, [found, blocked, dispatch, variantId, page, reloads, leftRef])

  if (context.gone) {
    return (
      <div className="flex flex-col gap-4">
        <h1 tabIndex={-1} className={pageTitleClass}>
          {VARIANT_UNAVAILABLE}
        </h1>
        <Link href={backHref} className={textLinkClass}>
          Voltar aos produtos
        </Link>
      </div>
    )
  }
  if (context.failure) {
    return (
      <div className={PRODUCTION_MESSAGE_CLASS}>
        <p role="alert">{productErrorMessage('query', context.failure).text}</p>
        <button type="button" className={buttonClass()} onClick={context.reload}>
          Tentar novamente
        </button>
      </div>
    )
  }
  if (!variant || !product) {
    return (
      <p className={PRODUCTION_MESSAGE_CLASS} role="status">
        Carregando…
      </p>
    )
  }

  const archived = variant.status === 'archived'
  const ref = { productId, variantId }
  return (
    <section className="flex flex-col gap-4">
      <header className="flex flex-col gap-4 border-b border-line pb-6">
        <Link href={productHref(productId)} className={textLinkClass}>
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar ao produto
        </Link>
        <div className="flex min-w-0 flex-col gap-2">
          <p className={eyebrowClass}>PRODUÇÃO</p>
          <h1 tabIndex={-1} className={`${pageTitleClass} wrap-anywhere`}>
            Produção de {variant.sku}
          </h1>
          <p className="text-sm wrap-anywhere text-ink-soft">{product.name}</p>
        </div>
        {canManage && !archived && (
          <div className={PRODUCTION_ACTIONS_CLASS}>
            <button
              ref={newRef}
              type="button"
              className={buttonClass({ variant: 'primary' })}
              onClick={() => setCreating(true)}
            >
              Nova ordem
            </button>
          </div>
        )}
        {canManage && archived && (
          <p className={PRODUCTION_NOTE_CLASS}>Variante arquivada não recebe novas ordens.</p>
        )}
      </header>
      <OrdersList
        entry={entry}
        page={page}
        variant={ref}
        onNavigate={(next) => router.push(variantOrdersHref(productId, variantId, next))}
        onRetry={() => setReloads((count) => count + 1)}
      />
      {creating && (
        <OrderDialog
          mode="create"
          variantId={variantId}
          onClose={() => setCreating(false)}
          onCreated={(created) => router.push(orderHref(created.id, ref))}
          returnFocusFallback={() => newRef.current}
        />
      )}
    </section>
  )
}
