'use client'

import { useEffect } from 'react'
import { selectProductListRequired } from '../../catalog/state/productSelectors'
import { productListApplied } from '../../catalog/state/productsSlice'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { useAppDispatch, useAppSelector } from '../../store/hooks'

/**
 * Para telas com links diretos a produtos: sem limpar a marca de troca de loja, a página aberta
 * voltaria à lista (PB-001).
 */
export function useProductLinks() {
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const required = useAppSelector(selectProductListRequired)
  useEffect(() => {
    if (!switching && required) dispatch(productListApplied())
  }, [switching, required, dispatch])
}
