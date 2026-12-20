'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, type RefObject } from 'react'
import { productListApplied } from '../../catalog/state/productsSlice'
import { selectProductListRequired } from '../../catalog/state/productSelectors'
import { PRODUCTS_PATH } from '../../catalog/ui/productsRoute'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { useAppDispatch, useAppSelector } from '../../store/hooks'

/**
 * Saída para a lista de produtos após a troca de loja: os ids abertos são da loja anterior e não
 * são mais consultados, mesmo antes de a navegação desmontar a página (research R11). Cópia local
 * do padrão da página de estoque, sem refatorar as telas existentes.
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
