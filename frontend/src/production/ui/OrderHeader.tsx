import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { selectCanSeeActualCost } from '../../costing/state/costingSelectors'
import { eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useAppSelector } from '../../store/hooks'
import { orderStatusLabel } from '../domain/productionFormat'
import type { Order } from '../domain/productionOrder'
import {
  orderHref,
  ordersHref,
  variantOrdersHref,
  type OrderSection,
  type VariantRef,
} from './productionRoute'
import {
  PRODUCTION_BADGE_CLASS,
  PRODUCTION_NAV_CLASS,
  PRODUCTION_NOTE_CLASS,
} from './productionStyles'

const SECTIONS: readonly { id: OrderSection; label: string }[] = [
  { id: 'resumo', label: 'Resumo' },
  { id: 'apontamentos', label: 'Apontamentos' },
  { id: 'materiais', label: 'Materiais' },
  { id: 'entregas', label: 'Entregas' },
]

/** Só com `costing.read` + `production.read`. */
const COST_SECTION = { id: 'custo', label: 'Custo' } as const

export const UNIDENTIFIED_VARIANT = 'Variante sem identificação'

export interface OrderHeaderProps {
  order: Order
  section: OrderSection
  /** Contexto da variante do endereço (coerente com a ordem), preservado nos links. */
  variant: VariantRef | null
  /** SKU, só com o contexto coerente e `catalog.products.read`. */
  sku: string | null
}

/** Título, variante, voltar e navegação entre as páginas da ordem (preserva `?produto&variante`). */
export function OrderHeader({ order, section, variant, sku }: OrderHeaderProps) {
  const canSeeCost = useAppSelector(selectCanSeeActualCost)
  const sections = canSeeCost ? [...SECTIONS, COST_SECTION] : SECTIONS
  const back = variant
    ? {
        href: variantOrdersHref(variant.productId, variant.variantId),
        label: 'Voltar às ordens da variante',
      }
    : { href: ordersHref(), label: 'Voltar às ordens' }
  return (
    <header className="flex flex-col gap-4 border-b border-line pb-4">
      <Link href={back.href} className={textLinkClass}>
        <ArrowLeft size={16} aria-hidden="true" />
        {back.label}
      </Link>
      <div className="flex min-w-0 flex-col gap-2">
        <p className={eyebrowClass}>ORDEM DE PRODUÇÃO</p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 tabIndex={-1} className={`${pageTitleClass} wrap-anywhere`}>
            Ordem {order.number}
          </h1>
          <span className={PRODUCTION_BADGE_CLASS}>{orderStatusLabel(order.status)}</span>
        </div>
        {sku ? (
          <p className="font-mono text-sm wrap-anywhere">
            <span>{sku}</span>
          </p>
        ) : (
          <p className={PRODUCTION_NOTE_CLASS}>
            <span>{UNIDENTIFIED_VARIANT}</span>
            {' — '}
            Abra pela página do produto para ver o SKU.
          </p>
        )}
      </div>
      <nav aria-label="Páginas da ordem" className={PRODUCTION_NAV_CLASS}>
        {sections.map((item) => (
          <Link
            key={item.id}
            href={orderHref(order.id, variant, item.id)}
            aria-current={item.id === section ? 'page' : undefined}
            className="rounded-md border border-line-strong bg-white px-3 py-1.5 text-sm font-bold aria-[current=page]:border-brand aria-[current=page]:bg-brand aria-[current=page]:text-white"
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  )
}
