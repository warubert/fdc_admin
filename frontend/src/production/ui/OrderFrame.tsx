'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { AccessDenied } from '../../identity/ui/Notices'
import { buttonClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useAppSelector } from '../../store/hooks'
import type { Order } from '../domain/productionOrder'
import { selectCanReadProduction } from '../state/productionSelectors'
import { OrderHeader } from './OrderHeader'
import { ORDER_NOT_FOUND, productionMessage } from './productionMessages'
import { ordersHref, PRODUCTION_PATH, type OrderSection } from './productionRoute'
import { PRODUCTION_MESSAGE_CLASS } from './productionStyles'
import { useLeftAfterTenantSwitch } from './useLeaveAfterTenantSwitch'
import { useOrderContext, type OrderContext } from './useOrderContext'

export type OrderViewContext = OrderContext & { order: Order; left: boolean }

export interface OrderFrameProps {
  section: OrderSection
  children: (context: OrderViewContext) => ReactNode
}

/**
 * Moldura das páginas da ordem (resumo e subpáginas): permissão, troca de loja, carregamento,
 * `404` ("Ordem não encontrada.", sem dados), falha e cabeçalho com a navegação.
 */
export function OrderFrame({ section, children }: OrderFrameProps) {
  const canRead = useAppSelector(selectCanReadProduction)
  // Fora da verificação de permissão: a nova loja pode não dar leitura e a página ainda precisa
  // voltar à lista de ordens.
  const left = useLeftAfterTenantSwitch(PRODUCTION_PATH)
  if (!canRead) return <AccessDenied />
  return <FrameContent section={section} left={left} render={children} />
}

function FrameContent({
  section,
  left,
  render,
}: {
  section: OrderSection
  left: boolean
  render: OrderFrameProps['children']
}) {
  const context = useOrderContext(left)
  const { entry, order, validId } = context
  const gone = !validId || (entry.status === 'failed' && entry.error?.kind === 'not_found')

  if (gone) {
    return (
      <div className="flex flex-col gap-4">
        <h1 tabIndex={-1} className={pageTitleClass}>
          {ORDER_NOT_FOUND}
        </h1>
        <Link href={ordersHref()} className={textLinkClass}>
          Voltar às ordens
        </Link>
      </div>
    )
  }
  if (!order) {
    if (entry.status === 'failed') {
      return (
        <div className={PRODUCTION_MESSAGE_CLASS}>
          <p role="alert">
            {productionMessage(entry.error ?? { kind: 'unexpected' }, 'query').text}
          </p>
          <button type="button" className={buttonClass()} onClick={context.reload}>
            Tentar de novo
          </button>
        </div>
      )
    }
    return (
      <p className={PRODUCTION_MESSAGE_CLASS} role="status" aria-busy="true">
        Carregando ordem…
      </p>
    )
  }
  return (
    <section className="flex flex-col gap-6">
      <OrderHeader order={order} section={section} variant={context.variantRef} sku={context.sku} />
      {entry.status === 'failed' && (
        <div className={PRODUCTION_MESSAGE_CLASS}>
          <p role="alert">
            {productionMessage(entry.error ?? { kind: 'unexpected' }, 'query').text}
          </p>
          <button type="button" className={buttonClass()} onClick={context.reload}>
            Tentar de novo
          </button>
        </div>
      )}
      {render({ ...context, order, left })}
    </section>
  )
}
