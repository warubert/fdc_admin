'use client'

import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { loadProduct } from '../application/productThunks'
import { locateVariant } from '../application/variantThunks'
import type { CatalogError } from '../domain/category'
import { isProductId, type Product } from '../domain/product'
import type { Variant } from '../domain/variant'
import { productListApplied } from '../state/productsSlice'
import {
  selectCurrentProduct,
  selectProductListRequired,
  selectProductsBackHref,
} from '../state/productSelectors'
import { selectLocatedVariant } from '../state/variantSelectors'
import { PRODUCTS_PATH } from './productsRoute'

/**
 * Saída para a lista após a troca de loja: os ids abertos são da loja anterior e não são mais
 * consultados, mesmo antes de a navegação desmontar a página. Fica fora da verificação de
 * permissão: a nova loja pode não dar acesso à página, que ainda precisa voltar aos produtos.
 */
export function useLeaveAfterTenantSwitch(): RefObject<boolean> {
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

export interface VariantPage {
  productId: string
  variantId: string
  /** Troca de loja em curso, lista exigida ou ids inválidos: nada é consultado. */
  blocked: boolean
  product: Product | null
  /** Só depois de o produto carregar e a variante ser localizada. */
  variant: Variant | null
  /** Id inválido, produto `404` ou variante não localizada. */
  gone: boolean
  /** Falha (não `404`) ao carregar o produto ou ao localizar a variante. */
  failure: CatalogError | null
  backHref: string
  reload: () => void
  /** Localiza a variante de novo (por exemplo, depois de um `404` numa ação). */
  relocate: () => void
}

/**
 * Produto e variante de uma página `/produtos/{id}/variantes/{vid}/...`: carrega o produto e,
 * depois dele, localiza a variante. Usado pelas páginas de estoque e de custos.
 */
export function useVariantPage(leftRef: RefObject<boolean>): VariantPage {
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
  const [reloads, setReloads] = useState(0)
  const [relocations, setRelocations] = useState(0)

  const blocked = !validIds || switching || listRequired
  const reload = useCallback(() => setReloads((count) => count + 1), [])
  const relocate = useCallback(() => setRelocations((count) => count + 1), [])

  useEffect(() => {
    if (!blocked && !leftRef.current) void dispatch(loadProduct({ productId }))
  }, [blocked, dispatch, productId, reloads, leftRef])

  const mine = current.productId === productId
  const product = mine && current.status === 'ready' ? current.product : null
  const productGone =
    validIds && mine && current.status === 'failed' && current.error?.kind === 'not_found'
  const productFailure =
    validIds && mine && current.status === 'failed' && !productGone ? current.error : null

  // A variante só é localizada depois de o produto carregar.
  const productLoaded = product !== null
  useEffect(() => {
    if (blocked || leftRef.current || !productLoaded) return
    void dispatch(locateVariant({ productId, variantId }))
  }, [blocked, dispatch, productId, variantId, productLoaded, reloads, relocations, leftRef])

  const variant =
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

  return {
    productId,
    variantId,
    blocked,
    product,
    variant: product ? variant : null,
    gone: !validIds || productGone || variantGone,
    failure: productFailure ?? (variantGone ? null : locateFailed),
    backHref,
    reload,
    relocate,
  }
}
