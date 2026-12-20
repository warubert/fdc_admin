'use client'

import { useParams } from 'next/navigation'
import { useCallback, useEffect, useState, type RefObject } from 'react'
import { loadProduct } from '../../catalog/application/productThunks'
import { locateVariant } from '../../catalog/application/variantThunks'
import type { CatalogError } from '../../catalog/domain/category'
import { isProductId, type Product } from '../../catalog/domain/product'
import type { Variant } from '../../catalog/domain/variant'
import {
  selectCurrentProduct,
  selectProductListRequired,
} from '../../catalog/state/productSelectors'
import { selectLocatedVariant } from '../../catalog/state/variantSelectors'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { useAppDispatch, useAppSelector } from '../../store/hooks'

export interface VariantContext {
  productId: string
  variantId: string
  versionId: string
  /** Identificadores do endereço com formato de UUID; senão nada é consultado. */
  validIds: boolean
  /** Troca de loja em curso ou concluída: nada é consultado. */
  blocked: boolean
  product: Product | null
  variant: Variant | null
  /** Identificador inválido, produto `404` ou variante não localizada. */
  gone: boolean
  /** Falha de carregamento do produto ou da variante (que não seja `404`). */
  failure: CatalogError | null
  /** Refaz a identificação (produto e variante). */
  reload: () => void
  /** Refaz só a localização da variante (depois de uma escrita que pode tê-la mudado). */
  relocate: () => void
}

/**
 * Identifica a variante da página (`loadProduct` + `locateVariant`, como `VariantStockScreen`),
 * para o estado da variante e o link de volta. A variante só é localizada depois de o produto
 * carregar (research R8).
 */
export function useVariantContext(leftRef: RefObject<boolean>): VariantContext {
  const params = useParams<{
    produtoId?: string | string[]
    varianteId?: string | string[]
    versaoId?: string | string[]
  }>()
  const productId = typeof params.produtoId === 'string' ? params.produtoId : ''
  const variantId = typeof params.varianteId === 'string' ? params.varianteId : ''
  const versionId = typeof params.versaoId === 'string' ? params.versaoId : ''
  const validIds = isProductId(productId) && isProductId(variantId)
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const listRequired = useAppSelector(selectProductListRequired)
  const current = useAppSelector(selectCurrentProduct)
  const located = useAppSelector(selectLocatedVariant)
  const [reloads, setReloads] = useState(0)
  const [relocations, setRelocations] = useState(0)

  const blocked = !validIds || switching || listRequired

  useEffect(() => {
    if (!blocked && !leftRef.current) void dispatch(loadProduct({ productId }))
  }, [blocked, dispatch, productId, reloads, leftRef])

  const mine = current.productId === productId
  const product = mine && current.status === 'ready' ? current.product : null
  const productGone =
    validIds && mine && current.status === 'failed' && current.error?.kind === 'not_found'
  const productFailure =
    validIds && mine && current.status === 'failed' && !productGone ? current.error : null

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
  const locateFailure =
    located.status === 'failed' &&
    located.productId === productId &&
    located.variantId === variantId
      ? located.error
      : null
  const variantGone = locateFailure?.kind === 'not_found'

  return {
    productId,
    variantId,
    versionId,
    validIds,
    blocked,
    product,
    variant,
    gone: !validIds || productGone || variantGone,
    failure: productFailure ?? (variantGone ? null : locateFailure),
    reload: useCallback(() => setReloads((count) => count + 1), []),
    relocate: useCallback(() => setRelocations((count) => count + 1), []),
  }
}
