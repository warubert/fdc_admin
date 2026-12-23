'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { selectTenantContextVersion } from '../../identity/state/selectors'
import { useAppSelector } from '../../store/hooks'

/**
 * `true` depois que a loja ativa mudou desde que a página abriu: o id da ordem é da loja
 * anterior e não pode mais ser consultado (research R15). Leva a `target` ao detectar a troca.
 * Fica fora da verificação de permissão: a nova loja pode não dar leitura de produção.
 */
export function useLeftAfterTenantSwitch(target: string): boolean {
  const router = useRouter()
  const version = useAppSelector(selectTenantContextVersion)
  const [initial] = useState(version)
  const left = version !== initial
  useEffect(() => {
    if (left) router.replace(target)
  }, [left, router, target])
  return left
}
