'use client'

import { useParams, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { loadProduct } from '../../catalog/application/productThunks'
import { locateVariant } from '../../catalog/application/variantThunks'
import { isProductId } from '../../catalog/domain/product'
import { selectCurrentProduct } from '../../catalog/state/productSelectors'
import { selectLocatedVariant } from '../../catalog/state/variantSelectors'
import { hasPermission } from '../../identity/domain/identity'
import { selectActiveMembership, selectIsSwitchingTenant } from '../../identity/state/selectors'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadOrder } from '../application/orderThunks'
import type { Order } from '../domain/productionOrder'
import { selectCanManageProduction, selectOrderEntry } from '../state/productionSelectors'
import type { Loadable } from '../state/loadable'
import type { VariantRef } from './productionRoute'
import { useProductionReferences } from './useProductionReferences'

export interface OrderContext {
  orderId: string
  /** Id do endereço com formato de UUID; senão nada é consultado. */
  validId: boolean
  entry: Loadable<Order>
  order: Order | null
  /** Contexto de variante do endereço, só quando coincide com a variante da ordem (R4). */
  variantRef: VariantRef | null
  /** SKU da variante, só com o contexto coerente e `catalog.products.read`. */
  sku: string | null
  canManage: boolean
  names: ReturnType<typeof useProductionReferences>
  reload: () => void
}

/**
 * Ordem aberta pelo endereço (`/producao/{id}`): consulta a ordem, identifica a variante pelos
 * parâmetros `?produto&variante` (sem varrer o catálogo — research R4) e carrega os índices de
 * nomes. `left` indica troca de loja: nada é consultado.
 */
export function useOrderContext(left: boolean): OrderContext {
  const params = useParams<{ ordemId?: string | string[] }>()
  const search = useSearchParams()
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const membership = useAppSelector(selectActiveMembership)
  const canManage = useAppSelector(selectCanManageProduction)
  const orderId = typeof params.ordemId === 'string' ? params.ordemId : ''
  const validId = isProductId(orderId)
  const blocked = !validId || switching || left
  const [reloads, setReloads] = useState(0)

  useEffect(() => {
    if (!blocked) void dispatch(loadOrder({ id: orderId }))
  }, [blocked, dispatch, orderId, reloads])

  const entry = useAppSelector((state) => selectOrderEntry(state, orderId))
  const order = entry.value ?? null
  const names = useProductionReferences(!blocked && order !== null)

  const rawProduct = search.get('produto') ?? ''
  const rawVariant = search.get('variante') ?? ''
  const variantRef: VariantRef | null =
    order !== null &&
    isProductId(rawProduct) &&
    isProductId(rawVariant) &&
    rawVariant === order.variantId
      ? { productId: rawProduct, variantId: rawVariant }
      : null

  // SKU: só com contexto coerente e permissão de leitura do catálogo.
  const canReadCatalog = membership ? hasPermission(membership, 'catalog.products.read') : false
  const identify = variantRef !== null && canReadCatalog && !blocked
  const productId = variantRef?.productId ?? ''
  const variantId = variantRef?.variantId ?? ''
  const current = useAppSelector(selectCurrentProduct)
  const located = useAppSelector(selectLocatedVariant)
  useEffect(() => {
    if (identify) void dispatch(loadProduct({ productId }))
  }, [identify, dispatch, productId])
  const productLoaded = current.productId === productId && current.status === 'ready'
  useEffect(() => {
    if (identify && productLoaded) void dispatch(locateVariant({ productId, variantId }))
  }, [identify, productLoaded, dispatch, productId, variantId])
  const sku =
    identify &&
    located.status === 'found' &&
    located.productId === productId &&
    located.variant.id === variantId
      ? located.variant.sku
      : null

  return {
    orderId,
    validId,
    entry,
    order,
    variantRef,
    sku,
    canManage,
    names,
    reload: useCallback(() => setReloads((count) => count + 1), []),
  }
}
