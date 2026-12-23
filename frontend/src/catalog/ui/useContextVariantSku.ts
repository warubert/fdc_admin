'use client'

import { useEffect } from 'react'
import { hasPermission } from '../../identity/domain/identity'
import { selectActiveMembership, selectIsSwitchingTenant } from '../../identity/state/selectors'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadProduct } from '../application/productThunks'
import { locateVariant } from '../application/variantThunks'
import { selectCurrentProduct } from '../state/productSelectors'
import { selectLocatedVariant } from '../state/variantSelectors'

/**
 * SKU da variante do contexto `?produto&variante` (research R7): só com os dois ids e
 * `catalog.products.read`, carregando o produto pelas rotas existentes; o catálogo nunca é
 * varrido. Sem contexto, com falha ou se a variante não for do produto: `null`.
 */
export function useContextVariantSku(
  productId: string | null,
  variantId: string | null,
): string | null {
  const dispatch = useAppDispatch()
  const membership = useAppSelector(selectActiveMembership)
  const switching = useAppSelector(selectIsSwitchingTenant)
  const canRead = membership ? hasPermission(membership, 'catalog.products.read') : false
  const identify = canRead && !switching && productId !== null && variantId !== null

  useEffect(() => {
    if (identify) void dispatch(loadProduct({ productId }))
  }, [identify, dispatch, productId])

  const current = useAppSelector(selectCurrentProduct)
  const productLoaded = current.productId === productId && current.status === 'ready'
  useEffect(() => {
    if (identify && productLoaded) void dispatch(locateVariant({ productId, variantId }))
  }, [identify, productLoaded, dispatch, productId, variantId])

  const located = useAppSelector(selectLocatedVariant)
  return identify &&
    located.status === 'found' &&
    located.productId === productId &&
    located.variant.id === variantId
    ? located.variant.sku
    : null
}
