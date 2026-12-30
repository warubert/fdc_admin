import { ArrowLeft, Pencil } from 'lucide-react'
import Link from 'next/link'
import type { RefObject } from 'react'
import { buttonClass, eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import {
  formatPackage,
  needsActiveVariantHint,
  productStatusLabel,
  productTransitions,
  type Product,
  type ProductTransition,
} from '../domain/product'
import { formatBrl } from '../domain/money'
import { STATUS_BADGE_CLASS } from './catalogStyles'
import { PRICE_MISSING } from './priceMessages'
import { ACTIVE_VARIANT_HINT } from './productMessages'

const TRANSITION_LABELS: Record<ProductTransition, string> = {
  activate: 'Ativar',
  archive: 'Arquivar',
  reactivate: 'Reativar',
}

export interface ProductHeaderProps {
  product: Product
  canWrite: boolean
  /** "Voltar aos produtos": página e filtro da última lista, quando conhecidos. */
  backHref: string
  onEdit: () => void
  /** Abre a confirmação da transição de estado escolhida. */
  onTransition: (transition: ProductTransition) => void
  titleRef?: RefObject<HTMLHeadingElement | null>
}

/** Cabeçalho da página do produto: dados e ações (contracts/ui-routes.md). */
export function ProductHeader({
  product,
  canWrite,
  backHref,
  onEdit,
  onTransition,
  titleRef,
}: ProductHeaderProps) {
  const transitions = productTransitions(product.status)
  const showHint = canWrite && transitions.some((item) => needsActiveVariantHint(product, item))
  return (
    <header className="flex flex-col gap-4 border-b border-line pb-6">
      <Link href={backHref} className={textLinkClass}>
        <ArrowLeft size={16} aria-hidden="true" />
        Voltar aos produtos
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <p className={eyebrowClass}>PRODUTO</p>
          <h1 ref={titleRef} tabIndex={-1} className={`${pageTitleClass} wrap-anywhere`}>
            {product.name}
          </h1>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
            <span className="font-mono text-[13px] wrap-anywhere">{product.slug}</span>
            <span className={STATUS_BADGE_CLASS}>{productStatusLabel(product.status)}</span>
            <span>Variantes ativas: {product.activeVariantCount}</span>
            <span>Preço: {product.price === null ? PRICE_MISSING : formatBrl(product.price)}</span>
            <span>
              Embalado: {product.package === null ? 'sem medidas' : formatPackage(product.package)}
            </span>
          </p>
          {product.description && (
            <p className="max-w-prose text-sm wrap-anywhere whitespace-pre-line text-ink-soft">
              {product.description}
            </p>
          )}
        </div>
        {canWrite && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass()} onClick={onEdit}>
              <Pencil size={16} aria-hidden="true" />
              Editar produto
            </button>
            {transitions.map((transition) => (
              <button
                key={transition}
                type="button"
                className={buttonClass()}
                onClick={() => onTransition(transition)}
              >
                {TRANSITION_LABELS[transition]}
              </button>
            ))}
          </div>
        )}
      </div>
      {showHint && <p className="text-sm text-ink-soft">{ACTIVE_VARIANT_HINT}</p>}
    </header>
  )
}
