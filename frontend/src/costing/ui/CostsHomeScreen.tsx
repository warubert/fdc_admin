'use client'

import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { selectActiveMembership } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { eyebrowClass, pageTitleClass } from '../../shared/ui/styles'
import { useAppSelector } from '../../store/hooks'
import { canReadValuation } from '../../valuation/domain/valuationPermissions'
import { canReadCostReports, canReadCosting } from '../domain/costingPermissions'
import {
  COSTS_ORDER_REPORT_PATH,
  COSTS_OVERHEAD_PATH,
  COSTS_STOCK_PATH,
  COSTS_VARIANT_REPORT_PATH,
} from './costingRoute'

const CARD_CLASS =
  'flex items-center justify-between gap-3 rounded-md border border-line bg-white px-4 py-4 text-ink no-underline hover:border-brand-ink'

interface Card {
  readonly href: string
  readonly title: string
  readonly description: string
}

const STOCK_CARD: Card = {
  href: COSTS_STOCK_PATH,
  title: 'Estoque valorizado',
  description: 'Valor em estoque e custo médio dos materiais da loja.',
}
const OVERHEAD_CARD: Card = {
  href: COSTS_OVERHEAD_PATH,
  title: 'Taxa de overhead',
  description: 'Taxa por hora de mão de obra direta para os custos indiretos.',
}

const REPORT_CARDS: readonly Card[] = [
  {
    href: COSTS_ORDER_REPORT_PATH,
    title: 'Custo por ordem encerrada',
    description: 'Custo real, padrão e variação das ordens encerradas no período.',
  },
  {
    href: COSTS_VARIANT_REPORT_PATH,
    title: 'Custo por variante',
    description: 'Custo médio por peça e variação acumulada por variante.',
  },
]

/** `/custos`: cartões-link só para o que a permissão do membro libera. Nada é consultado aqui. */
export function CostsHomeScreen() {
  const membership = useAppSelector(selectActiveMembership)
  const cards: Card[] = []
  if (membership && canReadValuation(membership)) cards.push(STOCK_CARD)
  if (membership && canReadCosting(membership)) cards.push(OVERHEAD_CARD)
  if (membership && canReadCostReports(membership)) cards.push(...REPORT_CARDS)
  if (cards.length === 0) return <AccessDenied />
  return (
    <section>
      <header className="border-b border-line pb-6">
        <p className={eyebrowClass}>CUSTOS</p>
        <h1 className={pageTitleClass}>Custos</h1>
      </header>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {cards.map((card) => (
          <li key={card.href}>
            <Link href={card.href} className={CARD_CLASS}>
              <span className="flex min-w-0 flex-col gap-1">
                <span className="font-display text-base font-bold">{card.title}</span>
                <span className="text-sm text-ink-soft">{card.description}</span>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
